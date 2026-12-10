import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
  type RouteFilter,
  type RouteFilterRule,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const SUB = "subid";
const RG = "rg1";
const FILTER = "filterName";
const RULE = "ruleName";
const FILTER_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeFilters/${FILTER}`;

const filterFixture: RouteFilter = {
  id: FILTER_PATH,
  name: FILTER,
  type: "Microsoft.Network/routeFilters",
  location: "West US",
  tags: { key1: "value1" },
  properties: { peerings: [], provisioningState: "Succeeded", rules: [] },
};

const ruleFixture: RouteFilterRule = {
  id: `${FILTER_PATH}/routeFilterRules/${RULE}`,
  name: RULE,
  location: "West US",
  properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" },
};

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.operationId}`)).toEqual([
      "GET RouteFilters_List",
      "GET RouteFilters_ListByResourceGroup",
      "DELETE RouteFilters_Delete",
      "GET RouteFilters_Get",
      "PATCH RouteFilters_Update",
      "PUT RouteFilters_CreateOrUpdate",
      "GET RouteFilterRules_ListByRouteFilter",
      "DELETE RouteFilterRules_Delete",
      "GET RouteFilterRules_Get",
      "PATCH RouteFilterRules_Update",
      "PUT RouteFilterRules_CreateOrUpdate",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(11);
  });
});

describe("path expansion", () => {
  test("expands and encodes template parameters", () => {
    expect(expandPath("/a/{b}/c/{d}", { b: "x y", d: 1 })).toBe("/a/x%20y/c/1");
  });

  test("rejects missing, traversal and control-character parameters", () => {
    expect(() => expandPath("/a/{b}", {})).toThrow("Missing required path parameter: b");
    expect(() => expandPath("/a/{b}", { b: "../etc" })).toThrow("Invalid path parameter");
    expect(() => expandPath("/a/{b}", { b: "x\r\ny" })).toThrow("Invalid path parameter");
  });
});

describe("OrchidClient", () => {
  test("routeFiltersList hits the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [filterFixture] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.routeFiltersList(SUB);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/routeFilters`);
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("routeFiltersListByResourceGroup scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.routeFiltersListByResourceGroup(SUB, RG, { apiVersion: "2019-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeFilters`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("routeFiltersGet forwards $expand and decodes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(filterFixture));
    const client = new OrchidClient({ fetch });
    const filter = await client.routeFiltersGet(
      { subscriptionId: SUB, resourceGroupName: RG, routeFilterName: FILTER },
      { expand: "peerings" }
    );
    expect(filter.name).toBe(FILTER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(FILTER_PATH);
    expect(url.searchParams.get("$expand")).toBe("peerings");
  });

  test("routeFiltersCreateOrUpdate PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(filterFixture, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.routeFiltersCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, routeFilterName: FILTER },
      { location: "West US" }
    );
    expect(created.location).toBe("West US");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US" });
  });

  test("routeFiltersUpdate PATCHes and routeFiltersDelete resolves empty bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(filterFixture) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const path = { subscriptionId: SUB, resourceGroupName: RG, routeFilterName: FILTER };
    const updated = await client.routeFiltersUpdate(path, { tags: { key1: "value1" } });
    expect(updated.name).toBe(FILTER);
    await expect(client.routeFiltersDelete(path)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("route filter rule operations cover list, get, put, patch and delete", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ value: [ruleFixture] });
      if (call === 5) return new Response(null, { status: 200 });
      return json(ruleFixture, call === 2 ? 200 : 201);
    });
    const client = new OrchidClient({ fetch });
    const filterPath = { subscriptionId: SUB, resourceGroupName: RG, routeFilterName: FILTER };
    const rulePath = { ...filterPath, ruleName: RULE };

    const listed = await client.routeFilterRulesListByRouteFilter(filterPath);
    expect(listed.value?.[0]?.name).toBe(RULE);
    const fetched = await client.routeFilterRulesGet(rulePath);
    expect(fetched.properties?.access).toBe("Allow");
    await client.routeFilterRulesCreateOrUpdate(rulePath, ruleFixture);
    await client.routeFilterRulesUpdate(rulePath, { properties: { access: "Deny" } });
    await expect(client.routeFilterRulesDelete(rulePath)).resolves.toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${FILTER_PATH}/routeFilterRules`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${FILTER_PATH}/routeFilterRules/${RULE}`);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ properties: { access: "Deny" } });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeFiltersList(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeFiltersList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.routeFiltersGet({ subscriptionId: SUB, resourceGroupName: RG, routeFilterName: FILTER })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeFiltersList(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.routeFiltersList(SUB, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUB })).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.routeFiltersList(SUB)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [filterFixture] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("route_filters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_filters_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_filters_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeFilterName: FILTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("route_filters_delete returns OK on an empty response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("route_filters_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeFilterName: FILTER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("route_filter_rules_create_or_update forwards a validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(ruleFixture, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("route_filter_rules_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeFilterName: FILTER,
      ruleName: RULE,
      body: ruleFixture,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe(RULE);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
