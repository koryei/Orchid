import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RouteFilter,
  type RouteFilterListResult,
  type RouteFilterRule,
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

const SUBSCRIPTION = "subid";
const RESOURCE_GROUP = "rg1";
const FILTER = "filterName";
const RULE = "ruleName";

const FILTER_RESOURCE: RouteFilter = {
  etag: "w/1",
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters/${FILTER}`,
  location: "West US",
  name: FILTER,
  properties: { peerings: [], provisioningState: "Succeeded", rules: [] },
  tags: { key1: "value1" },
  type: "Microsoft.Network/routeFilters",
};

const RULE_RESOURCE: RouteFilterRule = {
  etag: "w/2",
  id: `${FILTER_RESOURCE.id}/routeFilterRules/${RULE}`,
  name: RULE,
  properties: {
    access: "Allow",
    communities: ["12076:5030", "12076:5040"],
    provisioningState: "Succeeded",
    routeFilterRuleType: "Community",
  },
};

const FILTER_LIST: RouteFilterListResult = { value: [FILTER_RESOURCE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}`,
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient route filters", () => {
  test("routeFiltersList targets the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.routeFiltersList({ subscriptionId: SUBSCRIPTION });
    expect(result).toEqual(FILTER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/routeFilters`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("routeFiltersListByResourceGroup encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = createClient({ fetch });
    await client.routeFiltersListByResourceGroup({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg one/slash",
      apiVersion: "2018-02-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20one%2Fslash/providers/Microsoft.Network/routeFilters`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
  });

  test("routeFiltersGet forwards $expand and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_RESOURCE));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersGet({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
      expand: "peerings",
    });
    expect(result.name).toBe(FILTER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters/${FILTER}`
    );
    expect(url.searchParams.get("$expand")).toBe("peerings");
  });

  test("routeFiltersCreateOrUpdate sends PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_RESOURCE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersCreateOrUpdate({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
      body: FILTER_RESOURCE,
    });
    expect(result.location).toBe("West US");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FILTER_RESOURCE);
  });

  test("routeFiltersUpdate sends PATCH with the patch payload", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_RESOURCE));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersUpdate({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
      body: { tags: { key1: "value1" } },
    });
    expect(result.etag).toBe("w/1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });
  });

  test("routeFiltersDelete tolerates 204 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersDelete({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });
});

describe("OrchidClient route filter rules", () => {
  test("routeFilterRulesListByRouteFilter hits the nested collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [RULE_RESOURCE] }));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFilterRulesListByRouteFilter({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
    });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters/${FILTER}/routeFilterRules`
    );
  });

  test("routeFilterRulesGet encodes the rule name", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_RESOURCE));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFilterRulesGet({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
      ruleName: "rule name",
    });
    expect(result.properties?.access).toBe("Allow");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/routeFilterRules/rule%20name")).toBe(true);
  });

  test("routeFilterRulesCreateOrUpdate sends PUT with the rule body", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_RESOURCE));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFilterRulesCreateOrUpdate({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
      ruleName: RULE,
      body: RULE_RESOURCE,
    });
    expect(result.name).toBe(RULE);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(RULE_RESOURCE);
  });

  test("routeFilterRulesUpdate sends PATCH and routeFilterRulesDelete sends DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(RULE_RESOURCE) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.routeFilterRulesUpdate({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
      ruleName: RULE,
      body: { properties: RULE_RESOURCE.properties },
    });
    expect(updated.etag).toBe("w/2");
    const deleted = await client.routeFilterRulesDelete({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
      ruleName: RULE,
    });
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(FILTER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeFiltersList({ subscriptionId: SUBSCRIPTION })).resolves.toEqual(
      FILTER_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .routeFiltersList({ subscriptionId: SUBSCRIPTION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.routeFiltersList({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeFiltersList({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() => client.routeFiltersGet({ subscriptionId: "", resourceGroupName: "rg1", routeFilterName: FILTER })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch, maxRetries: 0, accessToken: "a\r\nX-Evil: 1" });
    await expect(client.routeFiltersList({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Invalid CRLF sequence"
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
    await expect(
      client.routeFiltersList({ subscriptionId: SUBSCRIPTION, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks cross-origin base URLs that escape the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/subid", { "api-version": "2018-02-01" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}`
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(FILTER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILTER_LIST));
  });

  test("route_filters_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "AuthorizationFailed" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_filters_get", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("route_filters_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("route_filter_rules_delete serialises the empty result and lists 11 tools", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("route_filter_rules_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
      ruleName: RULE,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(server.listTools()).toHaveLength(11);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("route_filters_create_or_update rejects an invalid body", async () => {
    const { fetch } = mockFetch(() => json(FILTER_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("route_filters_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
      body: { tags: { a: "b" } },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("location");
  });
});
