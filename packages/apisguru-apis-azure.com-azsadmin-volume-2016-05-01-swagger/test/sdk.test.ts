import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VolumeClient,
  createClient,
  type FetchLike,
  type Volume,
} from "../src/client";
import { MCP_TOOLS, VOLUME_SCHEMA, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUBSCRIPTION = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const RESOURCE_GROUP = "System.local";
const LOCATION = "local";
const STORAGE_SUB_SYSTEM = "S-Cluster.azurestack.local";
const STORAGE_POOL = "SU1_Pool";
const VOLUME = "05c1cbb7";

const POOL_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin" +
  "/fabricLocations/{location}/storageSubSystems/{storageSubSystem}/storagePools/{storagePool}/volumes";

const LIST_PATH =
  `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Fabric.Admin` +
  `/fabricLocations/${LOCATION}/storageSubSystems/${STORAGE_SUB_SYSTEM}/storagePools/${STORAGE_POOL}/volumes`;

const POOL_REF = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  location: LOCATION,
  storageSubSystem: STORAGE_SUB_SYSTEM,
  storagePool: STORAGE_POOL,
} as const;

const VOLUME_RESOURCE: Volume = {
  id: `${LIST_PATH}/${VOLUME}`,
  location: LOCATION,
  name: VOLUME,
  properties: {
    fileSystem: "CSVFS_ReFS",
    remainingSizeGB: 2191,
    sizeGB: 2540,
    volumeLabel: "SU1_Volume",
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/storageSubSystems/storagePools/volumes",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${POOL_PATH}`,
      `GET ${POOL_PATH}/{volume}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("VolumeClient", () => {
  test("listVolumes targets the admin host with api-version and decodes JSON", async () => {
    const payload = { value: [VOLUME_RESOURCE], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new VolumeClient({ fetch, token: "secret-token" });
    const result = await client.listVolumes({ ...POOL_REF, filter: "name eq 'SU1_Volume'" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-05-01");
    expect(url.searchParams.get("$filter")).toBe("name eq 'SU1_Volume'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getVolume fills every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME_RESOURCE));
    const client = createClient({ fetch });
    const result = await client.getVolume({ ...POOL_REF, volume: VOLUME });
    expect(result).toEqual(VOLUME_RESOURCE);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${LIST_PATH}/${VOLUME}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [VOLUME_RESOURCE] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new VolumeClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listVolumes(POOL_REF)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new VolumeClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getVolume({ ...POOL_REF, volume: VOLUME }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and bad protocols", async () => {
    const traversal = new VolumeClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getVolume({ ...POOL_REF, volume: "../secrets" })).rejects.toThrow(
      "Unsafe path parameter: volume"
    );

    const missing = new VolumeClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(missing.getVolume({ ...POOL_REF, volume: "" })).rejects.toThrow(
      "Missing path parameter: volume"
    );

    const malformed = new VolumeClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listVolumes(POOL_REF)).rejects.toThrow("Malformed JSON response");

    expect(() => new VolumeClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts on the caller signal", async () => {
    const injected = new VolumeClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Injected": "value\r\nX-Evil: 1" },
    });
    await expect(injected.listVolumes(POOL_REF)).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new VolumeClient({ fetch: hanging, maxRetries: 0 });
    const promise = client.listVolumes(POOL_REF, { signal: controller.signal });
    controller.abort();
    await expect(promise).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS).toHaveLength(2);
  });

  test("volumes_list handler executes the SDK call", async () => {
    const payload = { value: [VOLUME_RESOURCE] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new VolumeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "volumes_list");
    if (!tool) {
      throw new Error("volumes_list tool missing");
    }
    const result = await tool.handler(POOL_REF);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("volumes_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new VolumeClient({ fetch }));
    const invalid = await server.callTool("volumes_get", { ...POOL_REF, volume: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("volumes_get", { ...POOL_REF, volume: VOLUME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("Volume schema accepts the documented example and rejects unknown fields", () => {
    expect(VOLUME_SCHEMA.safeParse(VOLUME_RESOURCE).success).toBe(true);
    expect(VOLUME_SCHEMA.safeParse({ properties: { volumeLabel: "SU1_Volume" } }).success).toBe(true);
    expect(VOLUME_SCHEMA.safeParse({ bogus: true }).success).toBe(false);
    expect(VOLUME_SCHEMA.safeParse({ properties: { sizeGB: "not-a-number" } }).success).toBe(false);
  });
});
