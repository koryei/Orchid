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
  name: "filterName",
  location: "West US",
  tags: { key1: "value1" },
  type: "Microsoft.Network/routeFilters",
  properties: { provisioningState: "Succeeded", peerings: [], rules: [] },
};

const RULE: RouteFilterRule = {
  id: `${FILTER.id}/routeFilterRules/ruleName`,
  name: "ruleName",
  location: "West US",
  properties: {
    access: "Allow",
    communities: ["12076:5030", "12076:5040"],
    routeFilterRuleType: "Community",
    provisioningState: "Succeeded",
  },
};

const FILTER_LIST: RouteFilterListResult = { value: [FILTER] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("routeFiltersList hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersList({ subscriptionId: "subid" });
    expect(result).toEqual(FILTER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/routeFilters");
    expect(url.searchParams.get("api-version")).toBe("2017-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("routeFiltersListByResourceGroup encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = createClient({ fetch });
    await client.routeFiltersListByResourceGroup({ subscriptionId: "sub id", resourceGroupName: "rg 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/routeFilters"
    );
  });

  test("routeFiltersGet forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.routeFiltersGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      expand: "peerings",
    });
    expect(result).toEqual(FILTER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("peerings");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("routeFiltersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersCreateOrUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg1", routeFilterName: "filterName" },
      FILTER
    );
    expect(result.name).toBe("filterName");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FILTER);
  });

  test("routeFiltersUpdate issues PATCH and routeFiltersDelete tolerates 204", async () => {
    const patch = mockFetch(() => json(FILTER));
    const patchClient = new OrchidClient({ fetch: patch.fetch });
    await patchClient.routeFiltersUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg1", routeFilterName: "filterName" },
      { tags: { key1: "value1" } }
    );
    expect(patch.calls[0]?.method).toBe("PATCH");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const delClient = new OrchidClient({ fetch: del.fetch });
    const result = await delClient.routeFiltersDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(result).toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("routeFilterRulesGet, CreateOrUpdate, Update and Delete use the rule path", async () => {
    const params = {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      ruleName: "ruleName",
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 204 }) : json(RULE)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.routeFilterRulesGet(params)).toEqual(RULE);
    expect(await client.routeFilterRulesCreateOrUpdate(params, RULE)).toEqual(RULE);
    expect(await client.routeFilterRulesUpdate(params, { properties: RULE.properties })).toEqual(RULE);
    expect(await client.routeFilterRulesDelete(params)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(
        "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName/routeFilterRules/ruleName"
      );
    }
  });

  test("routeFilterRulesListByRouteFilter returns the rule list", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [RULE] }));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFilterRulesListByRouteFilter({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/routeFilterRules")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(FILTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.routeFiltersGet({ subscriptionId: "s", resourceGroupName: "rg", routeFilterName: "f" })
    ).resolves.toEqual(FILTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .routeFiltersList({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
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
    await expect(client.routeFiltersList({ subscriptionId: "subid" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeFiltersList({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/routeFilters")).toThrow(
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
      client.routeFiltersList({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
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
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILTER_LIST));
  });

  test("route_filters_create_or_update sends the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_create_or_update");
    if (!tool) {
      throw new Error("route_filters_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      body: FILTER,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FILTER);
  });

  test("route_filter_rules_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_filter_rules_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("route_filter_rules_get", {
      subscriptionId: "s",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      ruleName: "ruleName",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("route_filters_delete handler serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("route_filters_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
