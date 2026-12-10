import { describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  MCP_TOOLS_BY_NAME,
  NetworkApiError,
  NetworkAvailableDelegationsClient,
  SDK_ENDPOINTS,
  buildUrl,
  callMcpTool,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
}

interface MockRoute {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Builds a fetch double that records requests and replays queued routes. */
function createMockFetch(routes: MockRoute[]): { fetch: typeof globalThis.fetch; calls: RecordedRequest[] } {
  const calls: RecordedRequest[] = [];
  const queue = [...routes];
  const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    const route = queue.shift() ?? { status: 200, body: {} };
    const payload = route.body === undefined ? "" : JSON.stringify(route.body);
    return new Response(payload, {
      status: route.status ?? 200,
      headers: { "Content-Type": "application/json", ...(route.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const clientWith = (fetchImpl: typeof globalThis.fetch): NetworkAvailableDelegationsClient =>
  new NetworkAvailableDelegationsClient({
    baseUrl: "https://management.azure.com",
    token: "fake-token",
    fetch: fetchImpl,
    baseDelayMs: 0,
    maxRetries: 2,
  });

const subscriptionPage = {
  value: [
    {
      actions: ["Microsoft.Network/resource/action"],
      id: "/subscriptions/subId/providers/Microsoft.Network/availableDelegations/Microsoft.Provider.resourceType",
      name: "Microsoft.Provider.resourceType",
      serviceName: "Microsoft.Provider/resourceType",
      type: "Microsoft.Network/availableDelegations",
    },
  ],
};

describe("SDK_ENDPOINTS manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort()).toEqual([
      "AvailableDelegations_List",
      "AvailableResourceGroupDelegations_List",
    ]);
  });

  test("MCP_TOOLS declares strict Zod schemas and handlers for every endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });
});

describe("NetworkAvailableDelegationsClient", () => {
  test("lists subscription-level available delegations with api-version", async () => {
    const mock = createMockFetch([{ body: subscriptionPage }]);
    const client = clientWith(mock.fetch);
    const result = await client.listAvailableDelegations("subId", "westus");

    expect(result.value?.[0]?.serviceName).toBe("Microsoft.Provider/resourceType");
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      "https://management.azure.com/subscriptions/subId/providers/Microsoft.Network/locations/westus/availableDelegations?api-version=2018-11-01"
    );
    expect(call?.headers.get("Authorization")).toBe("Bearer fake-token");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("lists resource-group-level available delegations with encoded path segments", async () => {
    const mock = createMockFetch([{ body: { value: [] } }]);
    const client = clientWith(mock.fetch);
    await client.listAvailableResourceGroupDelegations("subId", "rg1", "eastus");

    expect(mock.calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/locations/eastus/availableDelegations?api-version=2018-11-01"
    );
  });

  test("follows nextLink pagination and concatenates pages", async () => {
    const nextLink =
      "https://management.azure.com/subscriptions/subId/providers/Microsoft.Network/locations/westus/availableDelegations?api-version=2018-11-01&$skipToken=abc";
    const mock = createMockFetch([
      { body: { value: [{ name: "first" }], nextLink } },
      { body: { value: [{ name: "second" }] } },
    ]);
    const client = clientWith(mock.fetch);
    const all = await client.listAllAvailableDelegations("subId", "westus");

    expect(all.map((entry) => entry.name)).toEqual(["first", "second"]);
    expect(mock.calls).toHaveLength(2);
    expect(mock.calls[1]?.url).toBe(nextLink);
  });

  test("retries retryable failures and honors Retry-After", async () => {
    const mock = createMockFetch([
      { status: 429, body: { error: "throttled" }, headers: { "Retry-After": "0" } },
      { status: 503, body: { error: "unavailable" } },
      { body: subscriptionPage },
    ]);
    const client = clientWith(mock.fetch);
    const result = await client.listAvailableDelegations("subId", "westus");

    expect(result.value).toHaveLength(1);
    expect(mock.calls).toHaveLength(3);
  });

  test("throws NetworkApiError with status and parsed body on client errors", async () => {
    const mock = createMockFetch([{ status: 400, body: { error: { code: "InvalidSubscriptionId" } } }]);
    const client = clientWith(mock.fetch);

    let caught: unknown;
    try {
      await client.listAvailableDelegations("subId", "westus");
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(NetworkApiError);
    const apiError = caught as NetworkApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.body).toEqual({ error: { code: "InvalidSubscriptionId" } });
    expect(mock.calls).toHaveLength(1);
  });

  test("rejects path traversal and origin-escaping inputs", async () => {
    const mock = createMockFetch([{ body: subscriptionPage }]);
    const client = clientWith(mock.fetch);

    await expect(client.listAvailableDelegations("../evil", "westus")).rejects.toThrow(/Unsafe path parameter/);
    expect(() => buildUrl("https://management.azure.com", "/x/{id}", {})).toThrow(/Missing required path parameter/);
    expect(() => buildUrl("ftp://management.azure.com", "/x")).toThrow(/Unsupported protocol/);
    expect(mock.calls).toHaveLength(0);
  });
});

describe("MCP tool handlers", () => {
  test("available_delegations_list validates input and calls the SDK", async () => {
    const mock = createMockFetch([{ body: subscriptionPage }]);
    const client = clientWith(mock.fetch);
    const tool = MCP_TOOLS_BY_NAME.get("available_delegations_list");

    expect(tool).toBeDefined();
    const result = await callMcpTool(
      "available_delegations_list",
      { subscriptionId: "subId", location: "westus" },
      client
    );
    expect((result as typeof subscriptionPage).value).toHaveLength(1);
    expect(mock.calls[0]?.url).toContain("/availableDelegations?api-version=2018-11-01");
  });

  test("available_resource_group_delegations_list rejects malformed arguments", async () => {
    const mock = createMockFetch([{ body: { value: [] } }]);
    const client = clientWith(mock.fetch);

    await expect(
      callMcpTool("available_resource_group_delegations_list", { subscriptionId: "subId", location: "westus" }, client)
    ).rejects.toThrow();
    expect(mock.calls).toHaveLength(0);

    const ok = await callMcpTool(
      "available_resource_group_delegations_list",
      { subscriptionId: "subId", resourceGroupName: "rg1", location: "westus" },
      client
    );
    expect(ok).toEqual({ value: [] });
  });

  test("unknown tools are rejected", async () => {
    const client = clientWith(createMockFetch([]).fetch);
    await expect(callMcpTool("nope", {}, client)).rejects.toThrow(/Unknown MCP tool/);
  });
});
