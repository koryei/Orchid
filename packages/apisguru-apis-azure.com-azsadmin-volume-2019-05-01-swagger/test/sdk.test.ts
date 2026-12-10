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

const VOLUMES_PATH =
  "/subscriptions/sub-1/resourceGroups/System.redmond/providers/Microsoft.Fabric.Admin/fabricLocations/redmond/scaleUnits/s-cluster/storageSubSystems/stbs/volumes";

const VOLUME: Volume = {
  id: `${VOLUMES_PATH}/48f356d4-362d-49cb-a021-fafffbe0e8ad`,
  location: "redmond",
  name: "redmond/s-cluster/stbs/48f356d4-362d-49cb-a021-fafffbe0e8ad",
  properties: {
    action: "",
    description: "",
    healthStatus: "Healthy",
    operationalStatus: "OK",
    remainingCapacityGB: 1317,
    repairStatus: "",
    totalCapacityGB: 1375,
    volumeLabel: "ObjStore_1",
  },
  tags: {},
  type: "Microsoft.Fabric.Admin/fabricLocations/scaleUnits/storageSubSystems/volumes",
};

const VOLUME_LIST: VolumeList = { value: [VOLUME] };

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "System.redmond",
  location: "redmond",
  scaleUnit: "s-cluster",
  storageSubSystem: "stbs",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems/{storageSubSystem}/volumes",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems/{storageSubSystem}/volumes/{volume}",
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual(["Volumes_List", "Volumes_Get"]);
  });
});

describe("OrchidClient", () => {
  test("volumesList hits the volumes collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.volumesList(SCOPE);
    expect(result).toEqual(VOLUME_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(VOLUMES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("volumesGet resolves a single volume and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME));
    const client = createClient({ fetch });
    const result = await client.volumesGet({ ...SCOPE, subscriptionId: "sub 1", volume: "volume/1" });
    expect(result).toEqual(VOLUME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(VOLUMES_PATH.replace("/subscriptions/sub-1", "/subscriptions/sub%201") + "/volume%2F1");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
  });

  test("forwards the $filter query parameter and custom api version", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME_LIST));
    const client = createClient({ fetch });
    await client.volumesList({ ...SCOPE, apiVersion: "2019-05-01", filter: "healthStatus eq 'Healthy'" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("healthStatus eq 'Healthy'");
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
  });

  test("sends the bearer token and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value", headers: { "x-ms-correlation": "abc" } });
    await client.volumesList(SCOPE);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("x-ms-correlation")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(VOLUME_LIST));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: 1" });
    await expect(client.volumesList(SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VOLUME_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.volumesList(SCOPE)).resolves.toEqual(VOLUME_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.volumesGet({ ...SCOPE, volume: "volume-1" }).catch((err: unknown) => err);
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
    const error = await client.volumesGet({ ...SCOPE, volume: "missing" }).catch((err: unknown) => err);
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
    await expect(client.volumesList(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/volumes")).toThrow("Unsupported protocol");
    expect(() => client.volumesList({ ...SCOPE, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.volumesList(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems/{storageSubSystem}/volumes",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/storageSubSystems/{storageSubSystem}/volumes/{volume}",
    ]);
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
    const result = await tool.handler({ ...SCOPE, filter: "healthStatus eq 'Healthy'" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VOLUME_LIST));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("healthStatus eq 'Healthy'");
  });

  test("volumes_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(VOLUME));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "volumes_get");
    if (!tool) {
      throw new Error("volumes_get tool missing");
    }
    const result = await tool.handler({ ...SCOPE, volume: "volume-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VOLUME));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${VOLUMES_PATH}/volume-1`);
  });

  test("tools validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("volumes_list", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("volumes_get", { ...SCOPE, volume: "volume-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("callTool serializes data, lists tools and rejects unknown names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(VOLUME_LIST)).fetch }));
    const ok = await server.callTool("volumes_list", SCOPE);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(VOLUME_LIST));
    expect(server.listTools()).toHaveLength(2);
    expect(server.listTools().map((tool) => tool.name)).toEqual(["volumes_list", "volumes_get"]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
