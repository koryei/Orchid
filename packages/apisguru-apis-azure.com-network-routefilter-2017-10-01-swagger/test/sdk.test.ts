import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RouteFilterClient,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const FILTER = "filterName";
const RULE = "ruleName";
const FILTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}";
const RULE_TEMPLATE = `${FILTER_TEMPLATE}/routeFilterRules/{ruleName}`;
const FILTER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters/${FILTER}`;
const RULE_PATH = `${FILTER_PATH}/routeFilterRules/${RULE}`;

const filterFixture: RouteFilter = {
  id: FILTER_PATH,
  location: "West US",
  name: FILTER,
  type: "Microsoft.Network/routeFilters",
};

const ruleFixture: RouteFilterRule = {
  id: RULE_PATH,
  name: RULE,
  properties: {
    access: "Allow",
    communities: ["12076:5030", "12076:5040"],
    routeFilterRuleType: "Community",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
      `DELETE ${FILTER_TEMPLATE}`,
      `GET ${FILTER_TEMPLATE}`,
      `PATCH ${FILTER_TEMPLATE}`,
      `PUT ${FILTER_TEMPLATE}`,
      `GET ${FILTER_TEMPLATE}/routeFilterRules`,
      `DELETE ${RULE_TEMPLATE}`,
      `GET ${RULE_TEMPLATE}`,
      `PATCH ${RULE_TEMPLATE}`,
      `PUT ${RULE_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RouteFilterClient", () => {
  test("listRouteFilters targets the management host with api-version and decodes JSON", async () => {
    const payload: RouteFilterListResult = { value: [filterFixture], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RouteFilterClient({ fetch, token: "secret-token" });
    const result = await client.listRouteFilters(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/routeFilters`);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listRouteFiltersByResourceGroup encodes the resource group path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listRouteFiltersByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters`
    );
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
  });

  test("getRouteFilter forwards $expand and createOrUpdateRouteFilter sends a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(filterFixture));
    const client = new RouteFilterClient({ fetch });
    await client.getRouteFilter(SUBSCRIPTION, RESOURCE_GROUP, FILTER, { expand: "peerings" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("peerings");

    const created = await client.createOrUpdateRouteFilter(SUBSCRIPTION, RESOURCE_GROUP, FILTER, {
      location: "West US",
    });
    expect(created).toEqual(filterFixture);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "West US" });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(FILTER_PATH);
  });

  test("updateRouteFilter patches and deleteRouteFilter resolves on 202", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(filterFixture) : new Response("", { status: 202 })
    );
    const client = createClient({ fetch });
    const updated = await client.updateRouteFilter(SUBSCRIPTION, RESOURCE_GROUP, FILTER, {
      tags: { key1: "value1" },
    });
    expect(updated).toEqual(filterFixture);
    expect(calls[0]?.method).toBe("PATCH");

    await expect(
      client.deleteRouteFilter(SUBSCRIPTION, RESOURCE_GROUP, FILTER)
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("route filter rule CRUD hits the nested rule path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ value: [ruleFixture] });
      if (call >= 2 && call <= 4) return json(ruleFixture);
      return new Response(null, { status: 204 });
    });
    const client = new RouteFilterClient({ fetch });

    const list: RouteFilterRuleListResult = await client.listRouteFilterRules(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      FILTER
    );
    expect(list.value?.[0]?.name).toBe(RULE);

    const got: RouteFilterRule = await client.getRouteFilterRule(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      FILTER,
      RULE
    );
    expect(got.properties?.access).toBe("Allow");

    const updated: RouteFilterRule = await client.updateRouteFilterRule(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      FILTER,
      RULE,
      { properties: ruleFixture.properties }
    );
    expect(updated).toEqual(ruleFixture);

    const created: RouteFilterRule = await client.createOrUpdateRouteFilterRule(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      FILTER,
      RULE,
      ruleFixture
    );
    expect(created).toEqual(ruleFixture);

    await expect(
      client.deleteRouteFilterRule(SUBSCRIPTION, RESOURCE_GROUP, FILTER, RULE)
    ).resolves.toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PATCH", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${FILTER_PATH}/routeFilterRules`);
    for (const call of calls.slice(1)) {
      expect(new URL(call.url).pathname).toBe(RULE_PATH);
    }
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new RouteFilterClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRouteFilters(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new RouteFilterClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listRouteFilters(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported base URLs", async () => {
    const traversal = new RouteFilterClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getRouteFilter(SUBSCRIPTION, "..", FILTER)
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new RouteFilterClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listRouteFilters(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new RouteFilterClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [filterFixture] }));
    const tools = createMcpTools(new RouteFilterClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [filterFixture] }));
  });

  test("route_filters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new RouteFilterClient({ fetch }));
    const invalid = await server.callTool("route_filters_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_filters_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("route_filter_rules_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(ruleFixture));
    const server = createMcpServer(new RouteFilterClient({ fetch }));
    const result = await server.callTool("route_filter_rules_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER,
      ruleName: RULE,
      body: ruleFixture,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ruleFixture);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
