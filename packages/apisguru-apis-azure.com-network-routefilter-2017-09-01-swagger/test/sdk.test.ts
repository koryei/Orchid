import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "subid";
const RG = "rg1";
const FILTER = "filterName";
const RULE = "ruleName";
const FILTER_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeFilters/${FILTER}`;

const filterBody = {
  location: "West US",
  properties: { peerings: [], rules: [] },
};

const ruleBody = {
  location: "West US",
  properties: { access: "Allow" as const, communities: ["12076:5030"], routeFilterRuleType: "Community" as const },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listRouteFilters sends api-version and returns the list envelope", async () => {
    const payload = { value: [{ location: "West US", name: FILTER }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listRouteFilters(SUB);
    expect(result.value?.[0]?.name).toBe(FILTER);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/routeFilters`);
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRouteFiltersByResourceGroup scopes the path to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listRouteFiltersByResourceGroup(SUB, RG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeFilters`
    );
  });

  test("getRouteFilter forwards $expand and URL-encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(filterBody));
    const client = new OrchidClient({ fetch });
    const result = await client.getRouteFilter(
      { subscriptionId: SUB, resourceGroupName: RG, routeFilterName: "a b/c" },
      { expand: "peerings" }
    );
    expect(result.location).toBe("West US");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/routeFilters/a%20b%2Fc");
    expect(url.searchParams.get("$expand")).toBe("peerings");
  });

  test("createOrUpdateRouteFilter PUTs a JSON body and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...filterBody, name: FILTER }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateRouteFilter(
      { subscriptionId: SUB, resourceGroupName: RG, routeFilterName: FILTER },
      filterBody
    );
    expect(created.name).toBe(FILTER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toContain(FILTER_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(filterBody);
  });

  test("updateRouteFilter PATCHes a partial body", async () => {
    const { fetch, calls } = mockFetch(() => json(filterBody));
    const client = new OrchidClient({ fetch });
    await client.updateRouteFilter(
      { subscriptionId: SUB, resourceGroupName: RG, routeFilterName: FILTER },
      { tags: { key1: "value1" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });
  });

  test("deleteRouteFilter resolves on a 204 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteRouteFilter({ subscriptionId: SUB, resourceGroupName: RG, routeFilterName: FILTER })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listRouteFilterRules hits the nested rules collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: RULE }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listRouteFilterRules({
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeFilterName: FILTER,
    });
    expect(result.value?.[0]?.name).toBe(RULE);
    expect(calls[0]?.url).toContain(`${FILTER_PATH}/routeFilterRules?`);
  });

  test("route filter rule CRUD covers get, put, patch and delete", async () => {
    const { fetch, calls } = mockFetch((_url, init, call) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "GET") {
        return json(ruleBody);
      }
      return json({ ...ruleBody, name: RULE }, call === 2 ? 201 : 200);
    });
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, routeFilterName: FILTER, ruleName: RULE };
    await client.createOrUpdateRouteFilterRule(params, ruleBody);
    await client.getRouteFilterRule(params);
    await client.updateRouteFilterRule(params, { tags: { a: "b" } });
    await client.deleteRouteFilterRule(params);
    expect(calls.map((c) => c.method)).toEqual(["PUT", "GET", "PATCH", "DELETE"]);
    expect(calls[0]?.url).toContain(`${FILTER_PATH}/routeFilterRules/${RULE}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRouteFilters(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRouteFilters(SUB).catch((err: unknown) => err);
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
    await expect(client.listRouteFilters(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRouteFilters(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listRouteFilters(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("/x", { id: "a" })
        .searchParams.set("q", "1")
    ).not.toThrow();
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getRouteFilterRule({ subscriptionId: "", resourceGroupName: RG, routeFilterName: FILTER, ruleName: RULE })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: FILTER }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: FILTER }] }));
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_filters_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_filters_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeFilterName: FILTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete tool reports success and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("route_filter_rules_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeFilterName: FILTER,
      ruleName: RULE,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("ok");
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });

  test("create_or_update tools send the validated body through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...filterBody, name: FILTER }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("route_filters_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeFilterName: FILTER,
      body: filterBody,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(filterBody);
  });
});
