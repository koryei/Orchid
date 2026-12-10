import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  FILTER,
  FILTERS,
  FILTER_BODY,
  FILTER_PARAMS,
  FILTER_PATH,
  RG,
  RG_FILTERS_PATH,
  RULE,
  RULE_BODY,
  RULE_NAME,
  RULE_PARAMS,
  RULE_PATH,
  RULES,
  RULES_PATH,
  SUB_FILTERS_PATH,
  SUB_ID,
} from "./fixtures";
import { SUB_FILTERS_TEMPLATE } from "./templates";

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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: SUB_FILTERS_TEMPLATE,
      operationId: "RouteFilters_List",
    });
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of [
      "RouteFilters_List",
      "RouteFilters_ListByResourceGroup",
      "RouteFilters_Delete",
      "RouteFilters_Get",
      "RouteFilters_Update",
      "RouteFilters_CreateOrUpdate",
      "RouteFilterRules_ListByRouteFilter",
      "RouteFilterRules_Delete",
      "RouteFilterRules_Get",
      "RouteFilterRules_Update",
      "RouteFilterRules_CreateOrUpdate",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("routeFiltersList hits the subscription path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTERS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.routeFiltersList({ subscriptionId: SUB_ID });
    expect(result).toEqual(FILTERS);
    expect(result.value?.[0]?.name).toBe("filterName");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUB_FILTERS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("routeFiltersListByResourceGroup interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTERS));
    const client = createClient({ fetch });
    const result = await client.routeFiltersListByResourceGroup({
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(RG_FILTERS_PATH);
  });

  test("routeFiltersGet forwards $expand and routeFiltersDelete accepts 204", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(FILTER)
    );
    const client = new OrchidClient({ fetch });
    const detail = await client.routeFiltersGet(FILTER_PARAMS, "peerings");
    expect(detail.properties?.provisioningState).toBe("Succeeded");
    const deleted = await client.routeFiltersDelete(FILTER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([FILTER_PATH, FILTER_PATH]);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("peerings");
    expect(calls[1]?.url.searchParams.has("$expand")).toBe(false);
  });

  test("routeFiltersCreateOrUpdate uses PUT and routeFiltersUpdate uses PATCH with bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const client = new OrchidClient({ fetch });
    const created = await client.routeFiltersCreateOrUpdate(FILTER_PARAMS, FILTER_BODY);
    expect(created.name).toBe("filterName");
    await client.routeFiltersUpdate(FILTER_PARAMS, { tags: { key1: "value1" } });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FILTER_BODY);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("rule operations target the routeFilterRules sub-paths", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "GET") {
        return calls.length === 1 ? json(RULES) : json(RULE);
      }
      return json(RULE);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.routeFilterRulesListByRouteFilter(FILTER_PARAMS);
    const got = await client.routeFilterRulesGet(RULE_PARAMS);
    await client.routeFilterRulesCreateOrUpdate(RULE_PARAMS, RULE_BODY);
    await client.routeFilterRulesUpdate(RULE_PARAMS, { properties: RULE_BODY.properties });
    await client.routeFilterRulesDelete(RULE_PARAMS);

    expect(list.value).toHaveLength(1);
    expect(got.name).toBe(RULE_NAME);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      RULES_PATH,
      RULE_PATH,
      RULE_PATH,
      RULE_PATH,
      RULE_PATH,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual(RULE_BODY);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(FILTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeFiltersGet(FILTER_PARAMS)).resolves.toEqual(FILTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeFiltersList({ subscriptionId: SUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.routeFiltersGet(FILTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeFiltersList({ subscriptionId: SUB_ID })).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(SUB_FILTERS_TEMPLATE)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(SUB_FILTERS_TEMPLATE, { subscriptionId: SUB_ID }).pathname).toBe(SUB_FILTERS_PATH);

    const { fetch } = mockFetch(() => json(FILTERS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.routeFiltersList({ subscriptionId: SUB_ID })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      abortingClient.routeFiltersList({ subscriptionId: SUB_ID }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(FILTERS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILTERS));
  });

  test("route_filters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_filters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      routeFilterName: "../escape",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_filters_get", FILTER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("route_filters_create_or_update and route_filters_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(FILTER)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("route_filters_create_or_update", {
      ...FILTER_PARAMS,
      body: FILTER_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("filterName");
    const deleted = await server.callTool("route_filters_delete", FILTER_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("rule tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "GET") {
        return calls.length === 1 ? json(RULES) : json(RULE);
      }
      return json(RULE);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const list = await server.callTool("route_filter_rules_list_by_route_filter", FILTER_PARAMS);
    expect(list.isError).toBeUndefined();
    const got = await server.callTool("route_filter_rules_get", RULE_PARAMS);
    expect(got.isError).toBeUndefined();
    const created = await server.callTool("route_filter_rules_create_or_update", {
      ...RULE_PARAMS,
      body: RULE_BODY,
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("route_filter_rules_update", {
      ...RULE_PARAMS,
      body: { properties: RULE_BODY.properties },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("route_filter_rules_delete", RULE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls).toHaveLength(5);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
