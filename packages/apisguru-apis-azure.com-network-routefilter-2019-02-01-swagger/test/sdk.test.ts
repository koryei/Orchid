import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RouteFilter,
  type RouteFilterListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const SUBSCRIPTION_ID = "subid";
const RESOURCE_GROUP = "rg1";
const FILTER_NAME = "filterName";
const RULE_NAME = "ruleName";

const FILTER: RouteFilter = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters/${FILTER_NAME}`,
  location: "West US",
  name: FILTER_NAME,
  type: "Microsoft.Network/routeFilters",
  tags: { key1: "value1" },
  properties: {
    provisioningState: "Succeeded",
    peerings: [],
    rules: [
      {
        id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters/${FILTER_NAME}/routeFilterRules/${RULE_NAME}`,
        name: RULE_NAME,
        properties: {
          access: "Allow",
          communities: ["12076:5030", "12076:5040"],
          routeFilterRuleType: "Community",
          provisioningState: "Succeeded",
        },
      },
    ],
  },
};

const FILTER_LIST: RouteFilterListResult = { value: [FILTER] };

const RULE = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters/${FILTER_NAME}/routeFilterRules/${RULE_NAME}`,
  name: RULE_NAME,
  properties: {
    access: "Allow" as const,
    communities: ["12076:5030"],
    routeFilterRuleType: "Community" as const,
  },
};

function scopedClient(fetch: FetchLike): OrchidClient {
  return new OrchidClient({
    fetch,
    subscriptionId: SUBSCRIPTION_ID,
    baseDelayMs: 1,
    maxDelayMs: 1,
    pollIntervalMs: 1,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
    ]);
    expect(new Set(keys).size).toBe(11);
    const client = createClient() as unknown as Record<string, unknown>;
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(typeof client[endpoint.sdkMethod]).toBe("function");
    }
  });
});

describe("OrchidClient", () => {
  test("listRouteFilters targets the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = scopedClient(fetch);
    const result = await client.listRouteFilters();
    expect(result).toEqual(FILTER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/providers/Microsoft.Network/routeFilters`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
  });

  test("listRouteFiltersByResourceGroup targets the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = scopedClient(fetch);
    await client.listRouteFiltersByResourceGroup({ resourceGroupName: RESOURCE_GROUP });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters`
    );
  });

  test("getRouteFilter sends $expand and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const client = scopedClient(fetch);
    const result = await client.getRouteFilter({
      resourceGroupName: "rg 1",
      routeFilterName: "filter/one",
      expand: "peerings",
    });
    expect(result.location).toBe("West US");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/rg%201/");
    expect(url.pathname).toContain("/routeFilters/filter%2Fone");
    expect(url.searchParams.get("$expand")).toBe("peerings");
  });

  test("createOrUpdateRouteFilter issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const client = scopedClient(fetch);
    const result = await client.createOrUpdateRouteFilter({
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      body: { location: "West US", tags: { key1: "value1" } },
    });
    expect(result.name).toBe(FILTER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      tags: { key1: "value1" },
    });
  });

  test("updateRouteFilter issues PATCH with the patch body", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const client = scopedClient(fetch);
    await client.updateRouteFilter({
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      body: { tags: { key1: "value1" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });
  });

  test("deleteRouteFilter tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = scopedClient(fetch);
    const result = await client.deleteRouteFilter({
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("rule operations use the nested routeFilterRules path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json({ value: [RULE] });
      }
      if (call === 2) {
        return json(RULE);
      }
      return json(RULE, 201);
    });
    const client = scopedClient(fetch);
    const listed = await client.listRouteFilterRules({
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
    });
    expect(listed.value).toHaveLength(1);
    const fetched = await client.getRouteFilterRule({
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      ruleName: RULE_NAME,
    });
    expect(fetched.name).toBe(RULE_NAME);
    const created = await client.createOrUpdateRouteFilterRule({
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      ruleName: RULE_NAME,
      body: RULE,
    });
    expect(created.properties?.access).toBe("Allow");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters/${FILTER_NAME}/routeFilterRules`
    );
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith(`/routeFilterRules/${RULE_NAME}`)).toBe(
      true
    );
    expect(calls[2]?.method).toBe("PUT");
  });

  test("updateRouteFilterRule patches and deleteRouteFilterRule handles 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(RULE) : new Response(null, { status: 204 })
    );
    const client = scopedClient(fetch);
    const updated = await client.updateRouteFilterRule({
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      ruleName: RULE_NAME,
      body: { properties: { access: "Deny", communities: [], routeFilterRuleType: "Community" } },
    });
    expect(updated.name).toBe(RULE_NAME);
    const removed = await client.deleteRouteFilterRule({
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      ruleName: RULE_NAME,
    });
    expect(removed).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "Throttled", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(FILTER_LIST)
    );
    const client = scopedClient(fetch);
    await expect(client.listRouteFilters()).resolves.toEqual(FILTER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "ServiceUnavailable", message: "down" }, 503, { "x-ms-request-id": "req-1" })
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION_ID,
      baseDelayMs: 1,
      maxDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listRouteFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("ServiceUnavailable");
      expect(error.requestId).toBe("req-1");
      expect(error.message).toBe("down");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = scopedClient(fetch);
    await expect(
      client.getRouteFilter({ resourceGroupName: RESOURCE_GROUP, routeFilterName: FILTER_NAME })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION_ID, maxRetries: 0 });
    await expect(client.listRouteFilters()).rejects.toThrow("Malformed JSON response");
  });

  test("requires a subscription id and rejects unsupported protocols", async () => {
    const { fetch } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch });
    await expect(client.listRouteFilters()).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    const insecure = new OrchidClient({ fetch, baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/routeFilters")).toThrow("Unsupported protocol");
    const traversal = scopedClient(fetch);
    expect(() =>
      traversal.buildUrl("/routeFilters/{routeFilterName}", { routeFilterName: ".." })
    ).toThrow("Invalid path parameter");
    expect(
      traversal.buildUrl("/routeFilters/{routeFilterName}", { routeFilterName: "../admin" })
        .pathname
    ).toBe("/routeFilters/..%2Fadmin");
  });

  test("rejects CRLF header injection and supports async token providers", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION_ID,
      headers: { "x-test": "a\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(injected.listRouteFilters()).rejects.toThrow("Invalid CRLF sequence");
    const provider = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION_ID,
      accessToken: async () => "fresh-token",
    });
    await provider.listRouteFilters();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({
      fetch: fetchImpl,
      subscriptionId: SUBSCRIPTION_ID,
      maxRetries: 0,
    });
    await expect(client.listRouteFilters({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("polls Azure-AsyncOperation when waitForCompletion is set", async () => {
    const { fetch, calls } = mockFetch((url, _init, call) => {
      if (call === 1) {
        return new Response(null, {
          status: 202,
          headers: {
            "Azure-AsyncOperation": "https://management.azure.com/async/op-1",
            Location: "https://management.azure.com/async/op-1",
          },
        });
      }
      if (url.pathname === "/async/op-1" && call === 2) {
        return json({ status: "InProgress" }, 200);
      }
      if (url.pathname === "/async/op-1") {
        return json({ status: "Succeeded" }, 200);
      }
      return json(FILTER);
    });
    const client = scopedClient(fetch);
    const result = await client.createOrUpdateRouteFilter({
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      body: { location: "West US" },
      waitForCompletion: true,
    });
    expect(result.name).toBe(FILTER_NAME);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "GET", "GET"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/async/op-1");
  });

  test("blocks polling an off-origin Azure-AsyncOperation URL", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { "Azure-AsyncOperation": "https://attacker.example/async" },
        })
    );
    const client = scopedClient(fetch);
    await expect(
      client.deleteRouteFilter({
        resourceGroupName: RESOURCE_GROUP,
        routeFilterName: FILTER_NAME,
        waitForCompletion: true,
      })
    ).rejects.toThrow("SSRF blocked");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(MCP_TOOLS).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("route_filters_list executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(FILTER_LIST));
    const tools = createMcpTools(scopedClient(fetch));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILTER_LIST));
  });

  test("route_filters_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(scopedClient(fetch));
    const invalid = await server.callTool("route_filters_get", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("route_filters_get", {
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("route_filter_rules_delete serialises an empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(scopedClient(fetch));
    const removed = await server.callTool("route_filter_rules_delete", {
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      ruleName: RULE_NAME,
    });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });

  test("route_filters_create_or_update forwards the body to PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const server = createMcpServer(scopedClient(fetch));
    const created = await server.callTool("route_filters_create_or_update", {
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      body: { location: "West US" },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US" });
  });
});
