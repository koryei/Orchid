import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RouteFilterClient,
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
const FILTER_NAME = "filterName";
const RULE_NAME = "ruleName";
const FILTER_BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters`;
const RULE_BASE = `${FILTER_BASE}/${FILTER_NAME}/routeFilterRules`;
const FILTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const RULE_TEMPLATE = `${FILTER_TEMPLATE}/{routeFilterName}/routeFilterRules`;

const filterFixture: RouteFilter = {
  id: `${FILTER_BASE}/${FILTER_NAME}`,
  location: "West US",
  name: FILTER_NAME,
  properties: { provisioningState: "Succeeded", peerings: [], rules: [] },
  tags: { key1: "value1" },
  type: "Microsoft.Network/routeFilters",
};

const ruleFixture: RouteFilterRule = {
  id: `${RULE_BASE}/${RULE_NAME}`,
  location: "West US",
  name: RULE_NAME,
  properties: {
    access: "Allow",
    communities: ["12076:5030", "12076:5040"],
    provisioningState: "Succeeded",
    routeFilterRuleType: "Community",
  },
  tags: { key1: "value1" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
      `GET ${FILTER_TEMPLATE}`,
      `DELETE ${FILTER_TEMPLATE}/{routeFilterName}`,
      `GET ${FILTER_TEMPLATE}/{routeFilterName}`,
      `PATCH ${FILTER_TEMPLATE}/{routeFilterName}`,
      `PUT ${FILTER_TEMPLATE}/{routeFilterName}`,
      `GET ${RULE_TEMPLATE}`,
      `DELETE ${RULE_TEMPLATE}/{ruleName}`,
      `GET ${RULE_TEMPLATE}/{ruleName}`,
      `PATCH ${RULE_TEMPLATE}/{ruleName}`,
      `PUT ${RULE_TEMPLATE}/{ruleName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("RouteFilterClient", () => {
  test("list targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [filterFixture], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RouteFilterClient({ fetch, token: "secret-token" });
    const result = await client.list(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/routeFilters`);
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get forwards $expand and listByResourceGroup scopes the path", async () => {
    const { fetch, calls } = mockFetch(() => json(filterFixture));
    const client = createClient({ fetch });
    await client.get(SUBSCRIPTION, RESOURCE_GROUP, FILTER_NAME, { expand: "peerings" });
    await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(`${FILTER_BASE}/${FILTER_NAME}`);
    expect(first.searchParams.get("$expand")).toBe("peerings");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(FILTER_BASE);
  });

  test("createOrUpdate sends a JSON body and returns the created filter", async () => {
    const { fetch, calls } = mockFetch(() => json(filterFixture, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, FILTER_NAME, filterFixture);
    expect(result).toEqual(filterFixture);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(filterFixture);
  });

  test("updateRouteFilter and deleteRouteFilter use PATCH and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(filterFixture) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(
      client.updateRouteFilter(SUBSCRIPTION, RESOURCE_GROUP, FILTER_NAME, { tags: { key1: "value1" } })
    ).resolves.toEqual(filterFixture);
    await expect(client.deleteRouteFilter(SUBSCRIPTION, RESOURCE_GROUP, FILTER_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${FILTER_BASE}/${FILTER_NAME}`);
  });

  test("rule CRUD methods resolve the nested rule path", async () => {
    const ruleList = { value: [ruleFixture], nextLink: "next" };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json(ruleFixture, 201);
      if (call === 4) return json(ruleList);
      if (call === 5) return new Response(null, { status: 200 });
      return json(ruleFixture);
    });
    const client = createClient({ fetch });
    await expect(
      client.createOrUpdateRule(SUBSCRIPTION, RESOURCE_GROUP, FILTER_NAME, RULE_NAME, ruleFixture)
    ).resolves.toEqual(ruleFixture);
    await expect(client.getRule(SUBSCRIPTION, RESOURCE_GROUP, FILTER_NAME, RULE_NAME)).resolves.toEqual(ruleFixture);
    await expect(
      client.updateRule(SUBSCRIPTION, RESOURCE_GROUP, FILTER_NAME, RULE_NAME, {
        properties: { access: "Deny", communities: ["12076:5030"], routeFilterRuleType: "Community" },
      })
    ).resolves.toEqual(ruleFixture);
    await expect(client.listRules(SUBSCRIPTION, RESOURCE_GROUP, FILTER_NAME)).resolves.toEqual(ruleList);
    await expect(
      client.deleteRule(SUBSCRIPTION, RESOURCE_GROUP, FILTER_NAME, RULE_NAME)
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "PATCH", "GET", "DELETE"]);
    expect(new URL(calls[4]?.url ?? "").pathname).toBe(`${RULE_BASE}/${RULE_NAME}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [filterFixture] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new RouteFilterClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SUBSCRIPTION)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new RouteFilterClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getRule(SUBSCRIPTION, RESOURCE_GROUP, FILTER_NAME, RULE_NAME).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new RouteFilterClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    await expect(traversal.get(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new RouteFilterClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.list(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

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
    const payload = { value: [filterFixture] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new RouteFilterClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("route_filters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new RouteFilterClient({ fetch }));
    const invalid = await server.callTool("route_filters_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_filters_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("route_filter_rules_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(ruleFixture, 201));
    const server = createMcpServer(new RouteFilterClient({ fetch }));
    const result = await server.callTool("route_filter_rules_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      ruleName: RULE_NAME,
      body: ruleFixture,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ruleFixture);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
