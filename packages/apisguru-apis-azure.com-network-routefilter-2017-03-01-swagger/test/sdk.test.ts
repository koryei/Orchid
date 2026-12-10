import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RouteFilter,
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
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName",
  location: "West US",
  name: "filterName",
  properties: { peerings: [], provisioningState: "Succeeded", rules: [] },
  tags: { key1: "value1" },
  type: "Microsoft.Network/routeFilters",
};

const RULE: RouteFilterRule = {
  id: `${FILTER.id}/routeFilterRules/ruleName`,
  location: "West US",
  name: "ruleName",
  properties: {
    access: "Allow",
    communities: ["12076:5030", "12076:5040"],
    provisioningState: "Succeeded",
    routeFilterRuleType: "Community",
  },
};

const BASE = "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/routeFilters";
const RULE_BASE = `${BASE}/filterName/routeFilterRules`;

const TEMPLATE_FILTER =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}";
const TEMPLATE_RULES = `${TEMPLATE_FILTER}/routeFilterRules`;
const TEMPLATE_RULE = `${TEMPLATE_RULES}/{ruleName}`;
const TEMPLATE_SUBSCRIPTION_FILTERS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";
const TEMPLATE_GROUP_FILTERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(11);
    expect(keys).toEqual([
      `GET ${TEMPLATE_SUBSCRIPTION_FILTERS}`,
      `GET ${TEMPLATE_GROUP_FILTERS}`,
      `DELETE ${TEMPLATE_FILTER}`,
      `GET ${TEMPLATE_FILTER}`,
      `PATCH ${TEMPLATE_FILTER}`,
      `PUT ${TEMPLATE_FILTER}`,
      `GET ${TEMPLATE_RULES}`,
      `DELETE ${TEMPLATE_RULE}`,
      `GET ${TEMPLATE_RULE}`,
      `PATCH ${TEMPLATE_RULE}`,
      `PUT ${TEMPLATE_RULE}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("routeFiltersList hits the subscription collection with api-version", async () => {
    const payload = { value: [FILTER] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersList({ subscriptionId: "sub" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/routeFilters");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("routeFiltersListByResourceGroup encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.routeFiltersListByResourceGroup({ subscriptionId: "sub id", resourceGroupName: "rg 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/routeFilters"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("routeFiltersGet sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.routeFiltersGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      expand: "peerings",
    });
    expect(result).toEqual(FILTER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE}/filterName`);
    expect(url.searchParams.get("$expand")).toBe("peerings");
  });

  test("routeFiltersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", routeFilterName: "filterName" },
      FILTER
    );
    expect(result.name).toBe("filterName");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FILTER);
  });

  test("routeFiltersUpdate issues PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const client = new OrchidClient({ fetch });
    await client.routeFiltersUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", routeFilterName: "filterName" },
      { tags: { key1: "value1" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });
  });

  test("routeFiltersDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.routeFiltersDelete({ subscriptionId: "sub", resourceGroupName: "rg1", routeFilterName: "filterName" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("routeFilterRulesListByRouteFilter returns the rule page", async () => {
    const payload = { value: [RULE], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFilterRulesListByRouteFilter({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RULE_BASE);
  });

  test("routeFilterRulesGet and routeFilterRulesUpdate use the rule path", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE));
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      ruleName: "ruleName",
    };
    const got = await client.routeFilterRulesGet(params);
    expect(got.name).toBe("ruleName");
    const updated = await client.routeFilterRulesUpdate(params, {
      properties: { access: "Deny", communities: ["12076:5030"], routeFilterRuleType: "Community" },
    });
    expect(updated.name).toBe("ruleName");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PATCH");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${RULE_BASE}/ruleName`);
  });

  test("routeFilterRulesCreateOrUpdate issues PUT and routeFilterRulesDelete issues DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(RULE)
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      ruleName: "ruleName",
    };
    const created = await client.routeFilterRulesCreateOrUpdate(params, RULE);
    expect(created.properties?.access).toBe("Allow");
    await expect(client.routeFilterRulesDelete(params)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(FILTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.routeFiltersGet({ subscriptionId: "sub", resourceGroupName: "rg1", routeFilterName: "filterName" })
    ).resolves.toEqual(FILTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeFiltersList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.routeFiltersGet({ subscriptionId: "sub", resourceGroupName: "rg1", routeFilterName: "missing" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeFiltersList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(BASE)).toThrow("Unsupported protocol");
    expect(() =>
      client.routeFiltersGet({ subscriptionId: "", resourceGroupName: "rg1", routeFilterName: "f" })
    ).toThrow("Missing required path parameter");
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
      client.routeFiltersList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(11);
    expect(keys).toContain(`GET ${TEMPLATE_FILTER}`);
    expect(keys).toContain(`PUT ${TEMPLATE_RULE}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list handler executes the SDK call", async () => {
    const payload = { value: [FILTER] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("route_filters_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_filters_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("route_filters_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("route_filters_create_or_update sends the request body", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_create_or_update");
    if (!tool) {
      throw new Error("route_filters_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      body: FILTER,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FILTER);
  });

  test("route_filter_rules_delete deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filter_rules_delete");
    if (!tool) {
      throw new Error("route_filter_rules_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      ruleName: "ruleName",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("route_filter_rules_list returns serialized data and unknown tools error", async () => {
    const payload = { value: [RULE] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("route_filter_rules_list_by_route_filter", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
