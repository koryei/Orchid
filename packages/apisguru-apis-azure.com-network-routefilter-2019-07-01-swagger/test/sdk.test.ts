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
  type RouteFilterRuleListResult,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const FILTER: RouteFilter = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName",
  location: "West US",
  name: "filterName",
  tags: { key1: "value1" },
  type: "Microsoft.Network/routeFilters",
  etag: "w/00000000-0000-0000-0000-000000000000",
  properties: { provisioningState: "Succeeded", peerings: [], rules: [] },
};

const FILTER_LIST: RouteFilterListResult = { value: [FILTER] };

const RULE: RouteFilterRule = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName/routeFilterRules/ruleName",
  name: "ruleName",
  location: "West US",
  etag: "w/00000000-0000-0000-0000-000000000000",
  properties: {
    access: "Allow",
    communities: ["12076:5030", "12076:5040"],
    routeFilterRuleType: "Community",
    provisioningState: "Succeeded",
  },
};

const RULE_LIST: RouteFilterRuleListResult = { value: [RULE] };

const RULE_PATH =
  "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName/routeFilterRules/ruleName";
const FILTER_PATH =
  "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName";

const RULE_PARAMS = {
  subscriptionId: "sub1",
  resourceGroupName: "rg1",
  routeFilterName: "filterName",
  ruleName: "ruleName",
};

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
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("routeFiltersList hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersList({ subscriptionId: "sub1" });
    expect(result).toEqual(FILTER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub1/providers/Microsoft.Network/routeFilters");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("routeFiltersListByResourceGroup interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = createClient({ fetch });
    const result = await client.routeFiltersListByResourceGroup({
      subscriptionId: "sub 1",
      resourceGroupName: "rg 1",
    });
    expect(result).toEqual(FILTER_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%201/providers/Microsoft.Network/routeFilters"
    );
  });

  test("routeFiltersGet passes $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.routeFiltersGet({
      subscriptionId: "sub1",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      expand: "peerings",
    });
    expect(result).toEqual(FILTER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(FILTER_PATH);
    expect(url.searchParams.get("$expand")).toBe("peerings");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("routeFiltersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersCreateOrUpdate(
      { subscriptionId: "sub1", resourceGroupName: "rg1", routeFilterName: "filterName" },
      FILTER
    );
    expect(result).toEqual(FILTER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FILTER);
  });

  test("routeFiltersUpdate issues PATCH and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersUpdate(
      { subscriptionId: "sub1", resourceGroupName: "rg1", routeFilterName: "filterName" },
      { tags: { key1: "value1" } }
    );
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });
  });

  test("routeFiltersDelete issues DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersDelete({
      subscriptionId: "sub1",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("routeFilterRulesListByRouteFilter reads the nested rules path", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFilterRulesListByRouteFilter({
      subscriptionId: "sub1",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(result).toEqual(RULE_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${FILTER_PATH}/routeFilterRules`);
  });

  test("routeFilterRulesGet reads a single rule", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFilterRulesGet(RULE_PARAMS);
    expect(result).toEqual(RULE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RULE_PATH);
  });

  test("routeFilterRulesCreateOrUpdate issues PUT with the rule body", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFilterRulesCreateOrUpdate(RULE_PARAMS, RULE);
    expect(result).toEqual(RULE);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(RULE);
  });

  test("routeFilterRulesUpdate issues PATCH and routeFilterRulesDelete issues DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE));
    const client = new OrchidClient({ fetch });
    await client.routeFilterRulesUpdate(RULE_PARAMS, { properties: RULE.properties });
    await client.routeFilterRulesDelete(RULE_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(FILTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.routeFiltersGet({ subscriptionId: "sub1", resourceGroupName: "rg1", routeFilterName: "filterName" })
    ).resolves.toEqual(FILTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .routeFiltersList({ subscriptionId: "sub1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.routeFiltersList({ subscriptionId: "sub1" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeFiltersList({ subscriptionId: "sub1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub1/providers/Microsoft.Network/routeFilters")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.routeFiltersList({ subscriptionId: "" })).toThrow(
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
    await expect(
      client.routeFiltersList({ subscriptionId: "sub1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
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
    const result = await tool.handler({ subscriptionId: "sub1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILTER_LIST));
  });

  test("route_filters_create_or_update validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_filters_create_or_update", { subscriptionId: "sub1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("route_filters_create_or_update", {
      subscriptionId: "sub1",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      body: FILTER,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FILTER);
  });

  test("route_filter_rules_get reports HTTP failures with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("route_filter_rules_get", RULE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("route_filter_rules_delete serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("route_filter_rules_delete", RULE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
