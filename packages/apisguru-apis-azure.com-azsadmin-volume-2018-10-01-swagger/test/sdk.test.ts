import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Volume,
  type VolumeList,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const VOLUMES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems/{storageSubSystem}/volumes";

const VOLUMES_PATH =
  "/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/scaleUnits/S-Cluster/storageSubSystems/S-Cluster.azurestack.local/volumes";

const VOLUME: Volume = {
  id: `${VOLUMES_PATH}/05c1cbb7`,
  location: "local",
  name: "05c1cbb7",
  properties: {
    action: "",
    description: "",
    healthStatus: "Healthy",
    operationalStatus: "OK",
    remainingCapacityGB: 30416,
    repairStatus: "",
    totalCapacityGB: 30797,
    volumeLabel: "SU1_Volume",
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/scaleUnits/storageSubSystems/volumes",
};

const VOLUME_LIST: VolumeList = { value: [VOLUME] };

const PATH_PARAMS = {
  subscriptionId: "sub-1",
  resourceGroupName: "System.local",
  location: "local",
  scaleUnit: "S-Cluster",
  storageSubSystem: "S-Cluster.azurestack.local",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([`GET ${VOLUMES_TEMPLATE}`, `GET ${VOLUMES_TEMPLATE}/{volume}`]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "Volumes_List",
      "Volumes_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("volumesList hits the volumes path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.volumesList(PATH_PARAMS);
    expect(result).toEqual(VOLUME_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(VOLUMES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("volumesGet appends the volume segment and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME));
    const client = createClient({ fetch });
    const result = await client.volumesGet({
      subscriptionId: "sub 1",
      resourceGroupName: "System.local",
      location: "local",
      scaleUnit: "S-Cluster",
      storageSubSystem: "S-Cluster.azurestack.local",
      volume: "volume/1",
      apiVersion: "2018-10-01",
    });
    expect(result).toEqual(VOLUME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/System.local/providers/Microsoft.Fabric.Admin/fabricLocations/local/scaleUnits/S-Cluster/storageSubSystems/S-Cluster.azurestack.local/volumes/volume%2F1"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("forwards the $filter query parameter on volumesList", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME_LIST));
    const client = new OrchidClient({ fetch });
    await client.volumesList({ ...PATH_PARAMS, filter: "healthStatus eq 'Healthy'" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("healthStatus eq 'Healthy'");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.volumesList(PATH_PARAMS);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VOLUME_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.volumesList(PATH_PARAMS)).resolves.toEqual(VOLUME_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.volumesList(PATH_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "volume not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.volumesGet({ ...PATH_PARAMS, volume: "missing" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "volume not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.volumesList(PATH_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions/x/volumes")).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient().volumesList({ ...PATH_PARAMS, subscriptionId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const { fetch } = mockFetch(() => json(VOLUME_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    const error = await client.volumesList(PATH_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toBe("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.volumesList(PATH_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${VOLUMES_TEMPLATE}`, `GET ${VOLUMES_TEMPLATE}/{volume}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("volumes_list handler executes the SDK call with $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "volumes_list");
    if (!tool) {
      throw new Error("volumes_list tool missing");
    }
    const result = await tool.handler({ ...PATH_PARAMS, filter: "healthStatus eq 'Healthy'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VOLUME_LIST));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("healthStatus eq 'Healthy'");
  });

  test("volumes_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("volumes_get", { ...PATH_PARAMS, volume: "vol-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VOLUME));
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/volumes/vol-1")).toBe(true);
  });

  test("volumes_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("volumes_list", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("volumes_list", PATH_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool lists tools and rejects unknown names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(VOLUME_LIST)).fetch }));
    expect(server.listTools()).toHaveLength(2);
    expect(server.listTools().map((tool) => tool.name)).toEqual(["volumes_list", "volumes_get"]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
