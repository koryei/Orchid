import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  FILTER,
  FILTER_LIST,
  FILTER_NAME,
  FILTER_PATH,
  RESOURCE_GROUP,
  RULE,
  RULE_LIST,
  RULE_NAME,
  RULE_PATH,
  SUB_ID,
} from "./fixtures";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

const FILTER_PARAMS = { resourceGroupName: RESOURCE_GROUP, routeFilterName: FILTER_NAME } as const;
const RULE_PARAMS = { ...FILTER_PARAMS, ruleName: RULE_NAME } as const;
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const FILTER_TEMPLATE = `${GROUP_PATH}/{routeFilterName}`;
const RULE_TEMPLATE = `${FILTER_TEMPLATE}/routeFilterRules/{ruleName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${SUBSCRIPTION_PATH}`,
      `GET ${GROUP_PATH}`,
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
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(11);
  });
});

describe("OrchidClient", () => {
  test("listRouteFilters hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listRouteFilters();
    expect(result.value?.[0]?.name).toBe(FILTER_NAME);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/routeFilters`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listRouteFiltersByResourceGroup scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listRouteFiltersByResourceGroup(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters`
    );
  });

  test("getRouteFilter interpolates path parameters and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getRouteFilter(FILTER_PARAMS, { expand: "peerings" });
    expect(result.location).toBe("West US");
    expect(calls[0]?.url.pathname).toBe(FILTER_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("peerings");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateRouteFilter sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateRouteFilter(FILTER_PARAMS, { location: "West US" });
    expect(created.name).toBe(FILTER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US" });
  });

  test("updateRouteFilter uses PATCH and deleteRouteFilter tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(FILTER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateRouteFilter(FILTER_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("West US");
    const deleted = await client.deleteRouteFilter(FILTER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.url.pathname).toBe(FILTER_PATH);
  });

  test("listRouteFilterRules reads the nested rules collection", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listRouteFilterRules(FILTER_PARAMS);
    expect(result.value?.[0]?.properties?.communities).toEqual(["12076:5030", "12076:5040"]);
    expect(calls[0]?.url.pathname).toBe(`${FILTER_PATH}/routeFilterRules`);
  });

  test("getRouteFilterRule resolves the rule sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const rule = await client.getRouteFilterRule(RULE_PARAMS);
    expect(rule.properties?.access).toBe("Allow");
    expect(calls[0]?.url.pathname).toBe(RULE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateRouteFilterRule, updateRouteFilterRule and deleteRouteFilterRule dispatch correctly", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(RULE)
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateRouteFilterRule(RULE_PARAMS, RULE);
    expect(created.name).toBe(RULE_NAME);
    const updated = await client.updateRouteFilterRule(RULE_PARAMS, {
      properties: { access: "Deny", communities: ["12076:5030"], routeFilterRuleType: "Community" },
    });
    expect(updated.name).toBe(RULE_NAME);
    await client.deleteRouteFilterRule(RULE_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === RULE_PATH)).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(FILTER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRouteFilter(FILTER_PARAMS)).resolves.toEqual(FILTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRouteFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getRouteFilter(FILTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listRouteFilters()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/routeFilters")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listRouteFilters({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getRouteFilter(FILTER_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`)
    );
  });

  test("route_filters_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(FILTER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILTER_LIST));
  });

  test("route_filters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("route_filters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_filters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("route_filters_create_or_update, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(FILTER)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, routeFilterName: FILTER_NAME };
    const created = await server.callTool("route_filters_create_or_update", {
      ...base,
      routeFilter: { location: "West US" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(FILTER_NAME);
    const updated = await server.callTool("route_filters_update", { ...base, routeFilter: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("route_filters_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("rule tools dispatch to the nested rule endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      ruleName: RULE_NAME,
    };
    const listed = await server.callTool("route_filter_rules_list_by_route_filter", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
    });
    expect(listed.isError).toBeUndefined();
    const got = await server.callTool("route_filter_rules_get", base);
    expect(got.isError).toBeUndefined();
    const created = await server.callTool("route_filter_rules_create_or_update", {
      ...base,
      routeFilterRule: {
        properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" },
      },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("route_filter_rules_update", {
      ...base,
      routeFilterRule: {
        properties: { access: "Deny", communities: ["12076:5030"], routeFilterRuleType: "Community" },
      },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("route_filter_rules_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${FILTER_PATH}/routeFilterRules`,
      `GET ${RULE_PATH}`,
      `PUT ${RULE_PATH}`,
      `PATCH ${RULE_PATH}`,
      `DELETE ${RULE_PATH}`,
    ]);
  });

  test("route_filters_list_by_resource_group rejects traversal and accepts a valid group", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const rejected = await server.callTool("route_filters_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: "../escape",
    });
    expect(rejected.isError).toBe(true);
    const ok = await server.callTool("route_filters_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters`
    );
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
