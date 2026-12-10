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
    calls.push({
      url: url.toString(),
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

const filter: RouteFilter = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName",
  location: "West US",
  name: "filterName",
  tags: { key1: "value1" },
  properties: {
    peerings: [],
    provisioningState: "Succeeded",
    rules: [
      {
        name: "ruleName",
        properties: {
          access: "Allow",
          communities: ["12076:5030", "12076:5040"],
          provisioningState: "Succeeded",
          routeFilterRuleType: "Community",
        },
      },
    ],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path/method", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(keys).toHaveLength(11);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listRouteFilters builds the subscription path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [filter] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", token: "tok" });
    const result = await client.listRouteFilters();
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/routeFilters");
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRouteFiltersByResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.listRouteFiltersByResourceGroup("rg 1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/routeFilters"
    );
  });

  test("getRouteFilter forwards $expand and the subscription override", async () => {
    const { fetch, calls } = mockFetch(() => json(filter));
    const client = new OrchidClient({ fetch });
    const result = await client.getRouteFilter(
      "rg1",
      "filterName",
      { expand: "peerings" },
      { subscriptionId: "other" }
    );
    expect(result.location).toBe("West US");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/other/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName"
    );
    expect(url.searchParams.get("$expand")).toBe("peerings");
  });

  test("createOrUpdateRouteFilter sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(filter, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.createOrUpdateRouteFilter("rg1", "filterName", filter);
    expect(result.name).toBe("filterName");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(filter);
  });

  test("updateRouteFilter uses PATCH and deleteRouteFilter tolerates empty bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(filter) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const updated = await client.updateRouteFilter("rg1", "filterName", { tags: { a: "b" } });
    expect(updated.name).toBe("filterName");
    await client.deleteRouteFilter("rg1", "filterName");
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("rule operations cover list, get, put, patch and delete", async () => {
    const rule: RouteFilterRule = {
      name: "ruleName",
      properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ value: [rule] });
      if (call === 5) return new Response(null, { status: 204 });
      return json(rule);
    });
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const listed = await client.listRouteFilterRules("rg1", "filterName");
    expect(listed.value).toHaveLength(1);
    await client.getRouteFilterRule("rg1", "filterName", "ruleName");
    await client.createOrUpdateRouteFilterRule("rg1", "filterName", "ruleName", rule);
    await client.updateRouteFilterRule("rg1", "filterName", "ruleName", { properties: rule.properties });
    await client.deleteRouteFilterRule("rg1", "filterName", "ruleName");
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("polls Azure-AsyncOperation until provisioningState is Succeeded", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return new Response(JSON.stringify(filter), {
          status: 202,
          headers: { "Azure-AsyncOperation": "https://management.azure.com/async/1" },
        });
      }
      if (call === 2) return json({ status: "InProgress", properties: { provisioningState: "Updating" } });
      return json(filter);
    });
    const client = new OrchidClient({ fetch, subscriptionId: "subid", pollIntervalMs: 1 });
    const result = await client.createOrUpdateRouteFilter("rg1", "filterName", filter);
    expect(result.name).toBe("filterName");
    expect(calls).toHaveLength(3);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1 });
    await expect(client.listRouteFilters()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    const error = await client.getRouteFilter("rg1", "missing").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on success and missing subscription ids", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listRouteFilters()).rejects.toThrow("Malformed JSON response");
    const noSub = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(noSub.listRouteFilters()).rejects.toThrow("subscriptionId is required");
  });

  test("rejects non-http protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/subscriptions/subid")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { "X-Test": "a\r\nInjected: 1" }, subscriptionId: "subid" });
    await expect(injected.listRouteFilters()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [filter] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.value[0].name).toBe("filterName");
  });

  test("route_filters_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("route_filters_create_or_update", {
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      body: { name: "filterName" },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("route_filters_create_or_update", {
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      body: { location: "West US" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports all tools", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
