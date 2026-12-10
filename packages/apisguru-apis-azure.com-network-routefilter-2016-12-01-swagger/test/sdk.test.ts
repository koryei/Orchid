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

const SUB = "sub-1";
const RG = "rg1";
const FILTER = "filterName";
const RULE = "ruleName";
const FILTERS_PATH = `/subscriptions/${SUB}/providers/Microsoft.Network/routeFilters`;
const GROUP_FILTERS_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeFilters`;
const FILTER_PATH = `${GROUP_FILTERS_PATH}/${FILTER}`;
const RULES_PATH = `${FILTER_PATH}/routeFilterRules`;
const RULE_PATH = `${RULES_PATH}/${RULE}`;

const FILTER_RESOURCE: RouteFilter = {
  id: FILTER_PATH,
  name: FILTER,
  type: "Microsoft.Network/routeFilters",
  location: "West US",
  etag: "w/1",
  tags: { key1: "value1" },
  properties: { provisioningState: "Succeeded", rules: [] },
};

const RULE_RESOURCE: RouteFilterRule = {
  id: RULE_PATH,
  name: RULE,
  etag: "w/2",
  tags: { key1: "value1" },
  properties: {
    access: "Allow",
    communities: ["12076:5030", "12076:5040"],
    provisioningState: "Succeeded",
    routeFilterRuleType: "Community",
  },
};

const FILTER_LIST = { value: [FILTER_RESOURCE], nextLink: "" };
const RULE_LIST = { value: [RULE_RESOURCE], nextLink: "" };

const SPEC_ENDPOINTS: readonly string[] = [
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
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const manifest = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(manifest).toEqual([...SPEC_ENDPOINTS]);
    expect(new Set(manifest).size).toBe(SPEC_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("routeFiltersList hits the subscription path with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value", subscriptionId: SUB });
    const result = await client.routeFiltersList();
    expect(result).toEqual(FILTER_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(FILTERS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("routeFiltersListByResourceGroup interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = createClient({ fetch, subscriptionId: SUB, apiVersion: "2019-01-01" });
    await client.routeFiltersListByResourceGroup({ resourceGroupName: RG });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(GROUP_FILTERS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("routeFiltersGet forwards $expand and routeFiltersDelete issues DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_RESOURCE));
    const client = createClient({ fetch, subscriptionId: SUB });
    const filter = await client.routeFiltersGet({ resourceGroupName: RG, routeFilterName: FILTER, expand: "peerings" });
    expect(filter.location).toBe("West US");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("peerings");

    const { fetch: deleteFetch, calls: deleteCalls } = mockFetch(() => new Response("", { status: 204 }));
    const deleteClient = createClient({ fetch: deleteFetch, subscriptionId: SUB });
    await deleteClient.routeFiltersDelete({ resourceGroupName: RG, routeFilterName: FILTER });
    expect(deleteCalls[0]?.method).toBe("DELETE");
    expect(new URL(deleteCalls[0]?.url ?? "").pathname).toBe(FILTER_PATH);
  });

  test("routeFiltersCreateOrUpdate and routeFiltersUpdate send JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_RESOURCE));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.routeFiltersCreateOrUpdate(
      { resourceGroupName: RG, routeFilterName: FILTER },
      { location: "West US", tags: { key1: "value1" } }
    );
    await client.routeFiltersUpdate(
      { resourceGroupName: RG, routeFilterName: FILTER },
      { tags: { key1: "value2" } }
    );
    expect(calls.map((c) => c.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US", tags: { key1: "value1" } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { key1: "value2" } });
  });

  test("route filter rule operations cover list, get, create-or-update, update and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response("", { status: 200 });
      }
      return url.pathname === RULES_PATH ? json(RULE_LIST) : json(RULE_RESOURCE);
    });
    const client = createClient({ fetch, subscriptionId: SUB });
    const params = { resourceGroupName: RG, routeFilterName: FILTER, ruleName: RULE };
    const list = await client.routeFilterRulesListByRouteFilter({ resourceGroupName: RG, routeFilterName: FILTER });
    expect(list).toEqual(RULE_LIST);
    const rule = await client.routeFilterRulesGet(params);
    expect(rule.name).toBe(RULE);
    await client.routeFilterRulesCreateOrUpdate(params, RULE_RESOURCE);
    await client.routeFilterRulesUpdate(params, { tags: { key1: "value1" } });
    await client.routeFilterRulesDelete(params);
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(RULE_PATH);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual(RULE_RESOURCE);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });
  });

  test("requires a subscription id before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = createClient({ fetch });
    await expect(client.routeFiltersList()).rejects.toThrow("subscriptionId is required");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(FILTER_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeFiltersList()).resolves.toEqual(FILTER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeFiltersList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.routeFiltersList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.routeFiltersList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.routeFiltersList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps every URL on the configured origin", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(FILTERS_PATH)
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl(FILTERS_PATH).origin).toBe("https://example.test");
    expect(client.buildUrl("https://evil.test/x").origin).toBe("https://example.test");
  });

  test("rejects CRLF header injection before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, headers: { "x-bad": "a\r\nb" } });
    await expect(client.routeFiltersList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = createClient({ fetch, subscriptionId: SUB });
    await expect(
      client.routeFiltersGet({ resourceGroupName: RG, routeFilterName: "../secrets" })
    ).rejects.toThrow("Invalid path parameter routeFilterName");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([...SPEC_ENDPOINTS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ apiVersion: "2016-12-01" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILTER_LIST));
    expect(calls).toHaveLength(1);
  });

  test("path parameters are validated before execution", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("route_filter_rules_list_by_route_filter", {
      resourceGroupName: RG,
      routeFilterName: "../etc",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("route_filter_rules_list_by_route_filter", {
      resourceGroupName: RG,
      routeFilterName: FILTER,
    });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("write tools forward validated bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_RESOURCE));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("route_filter_rules_create_or_update", {
      resourceGroupName: RG,
      routeFilterName: FILTER,
      ruleName: RULE,
      body: { properties: { access: "Maybe", routeFilterRuleType: "Community", communities: [] } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("route_filter_rules_create_or_update", {
      resourceGroupName: RG,
      routeFilterName: FILTER,
      ruleName: RULE,
      body: RULE_RESOURCE,
    });
    expect(valid.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RULE_PATH);
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const failure = await server.callTool("route_filters_get", {
      resourceGroupName: RG,
      routeFilterName: FILTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and every tool is listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
