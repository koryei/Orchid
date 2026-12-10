import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageSyncService,
  type SyncGroup,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const SERVICE: StorageSyncService = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.StorageSync/storageSyncServices/sss",
  location: "westus",
  name: "sss",
  properties: { storageSyncServiceStatus: 0, storageSyncServiceUid: "uid" },
  tags: {},
  type: "Microsoft.StorageSync/storageSyncServices",
};

const SYNC_GROUP: SyncGroup = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.StorageSync/storageSyncServices/sss/syncGroups/sg",
  name: "sg",
  properties: { syncGroupStatus: "0", uniqueId: "unique" },
  type: "Microsoft.StorageSync/storageSyncServices/syncGroups",
};

const SCOPE = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  storageSyncServiceName: "sss",
  syncGroupName: "sg",
};

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations with unique operation ids", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(37);
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(keys.length);
    expect(keys).toContain("GET /providers/Microsoft.StorageSync/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/postbackup"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/locations/{locationName}/workflows/{workflowId}/operations/{operationId}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.StorageSync/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe("https://management.azure.com");
    expect(call?.url.pathname).toBe("/providers/Microsoft.StorageSync/operations");
    expect(call?.url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("storageSyncServicesGet interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = createClient({ fetch });
    const result = await client.storageSyncServicesGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      storageSyncServiceName: "sss",
    });
    expect(result).toEqual(SERVICE);
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.StorageSync/storageSyncServices/sss"
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("syncGroupsCreate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SYNC_GROUP));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.syncGroupsCreate(SCOPE, { properties: {} });
    expect(result).toEqual(SYNC_GROUP);
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.body).toBe(JSON.stringify({ properties: {} }));
  });

  test("syncGroupsDelete tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.syncGroupsDelete(SCOPE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("cloudEndpointsPreRestore posts the restore request body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const body = { partition: "p1", replicaGroup: "rg1", requestId: "r1" };
    await client.cloudEndpointsPreRestore({ ...SCOPE, cloudEndpointName: "ce" }, body);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname.endsWith("/cloudEndpoints/ce/prerestore")).toBe(true);
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVICE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.storageSyncServicesGet({ subscriptionId: "s", resourceGroupName: "rg", storageSyncServiceName: "sss" })
    ).resolves.toEqual(SERVICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unknown operations and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.StorageSync/operations")).toThrow(
      "Unsupported protocol"
    );
    await expect(client.call("StorageSyncServices_Get", {})).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    await expect(client.call("Does_Not_Exist", {})).rejects.toThrow("Unknown operation");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with unique names and strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (let i = 0; i < MCP_TOOLS.length; i += 1) {
      const tool = MCP_TOOLS[i];
      const endpoint = SDK_ENDPOINTS[i];
      expect(tool?.method).toBe(endpoint?.method);
      expect(tool?.path).toBe(endpoint?.path);
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(typeof tool?.handler).toBe("function");
      expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.StorageSync/storageSyncServices/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({ apiVersion: "2019-06-01" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("validates input and reports HTTP failures through the server", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("sync_groups_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("sync_groups_get", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("serializes successful data and rejects unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SYNC_GROUP)).fetch }));
    const ok = await server.callTool("sync_groups_get", SCOPE);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(SYNC_GROUP));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("serializes empty action results as null and forwards JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const abortTool = tools.find((entry) => entry.name === "workflows_abort");
    if (!abortTool) {
      throw new Error("workflows_abort tool missing");
    }
    const result = await abortTool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      storageSyncServiceName: "sss",
      workflowId: "wf",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname.endsWith("/workflows/wf/abort")).toBe(true);

    const recallTool = tools.find((entry) => entry.name === "server_endpoints_recall_action");
    if (!recallTool) {
      throw new Error("server_endpoints_recall_action tool missing");
    }
    await recallTool.handler({
      ...SCOPE,
      serverEndpointName: "se",
      body: { pattern: "*.txt", recallPath: "/" },
    });
    expect(calls[1]?.body).toBe(JSON.stringify({ pattern: "*.txt", recallPath: "/" }));
  });
});
