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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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
  properties: { provisioningState: "Succeeded" },
};

const rule: RouteFilterRule = {
  name: "ruleName",
  properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" },
};

const scope = { subscriptionId: "subid", resourceGroupName: "rg1", routeFilterName: "filterName" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters");
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listRouteFilters hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [filter] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listRouteFilters({ subscriptionId: "subid" });
    expect(result.value?.[0]?.name).toBe("filterName");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/routeFilters");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRouteFiltersByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listRouteFiltersByResourceGroup({ subscriptionId: "subid", resourceGroupName: "rg 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/routeFilters"
    );
  });

  test("getRouteFilter forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(filter));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getRouteFilter({ ...scope, expand: "peerings" });
    expect(result.location).toBe("West US");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("peerings");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdateRouteFilter PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(filter, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateRouteFilter({
      ...scope,
      body: { location: "West US" },
    });
    expect(result.name).toBe("filterName");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US" });
  });

  test("updateRouteFilter PATCHes and deleteRouteFilter resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(filter) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.updateRouteFilter({ ...scope, body: { tags: { k: "v" } } });
    await client.deleteRouteFilter(scope);
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("route filter rule operations use the nested rule path", async () => {
    const { fetch, calls } = mockFetch(() => json(rule));
    const client = new OrchidClient({ fetch });
    await client.listRouteFilterRules(scope);
    await client.getRouteFilterRule({ ...scope, ruleName: "ruleName" });
    await client.createOrUpdateRouteFilterRule({ ...scope, ruleName: "ruleName", body: rule });
    await client.updateRouteFilterRule({ ...scope, ruleName: "ruleName", body: rule });
    const paths = calls.map((c) => new URL(c.url).pathname);
    expect(paths[0]).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName/routeFilterRules"
    );
    expect(paths[1]).toBe(`${paths[0]}/ruleName`);
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "PATCH"]);
  });

  test("deleteRouteFilterRule issues a DELETE on the rule path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteRouteFilterRule({ ...scope, ruleName: "ruleName" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/routeFilterRules/ruleName")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRouteFilters({ subscriptionId: "subid" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRouteFilters({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listRouteFilters({ subscriptionId: "subid" })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.getRouteFilter(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal and rejects cross-origin base URLs", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listRouteFilters({ subscriptionId: "subid", signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getRouteFilter({ ...scope, routeFilterName: "" })).rejects.toThrow(
      "Missing path parameter: routeFilterName"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toHaveLength(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [filter] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe("filterName");
  });

  test("route_filters_create_or_update validates input and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json(filter, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("route_filters_create_or_update", {
      ...scope,
      body: { location: "West US" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const invalid = await server.callTool("route_filters_create_or_update", { ...scope, body: {} });
    expect(invalid.isError).toBe(true);
  });

  test("route_filters_get reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("route_filters_get", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
