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

const subscription = "subid";
const resourceGroup = "rg1";
const filterName = "filterName";
const ruleName = "ruleName";

const sampleFilter = {
  id: `/subscriptions/${subscription}/resourceGroups/${resourceGroup}/providers/Microsoft.Network/routeFilters/${filterName}`,
  location: "West US",
  name: filterName,
  type: "Microsoft.Network/routeFilters",
  properties: { provisioningState: "Succeeded", peerings: [], rules: [] },
};

const sampleRule = {
  id: `${sampleFilter.id}/routeFilterRules/${ruleName}`,
  name: ruleName,
  properties: {
    access: "Allow",
    communities: ["12076:5030"],
    routeFilterRuleType: "Community",
    provisioningState: "Succeeded",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listRouteFilters hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleFilter] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listRouteFilters(subscription);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(`/subscriptions/${subscription}/providers/Microsoft.Network/routeFilters`);
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRouteFiltersByResourceGroup uses the configured subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: subscription });
    await client.listRouteFiltersByResourceGroup(resourceGroup);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${subscription}/resourceGroups/${resourceGroup}/providers/Microsoft.Network/routeFilters`
    );
  });

  test("getRouteFilter forwards $expand and percent-encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleFilter));
    const client = new OrchidClient({ fetch, subscriptionId: subscription });
    const filter = await client.getRouteFilter("rg 1", filterName, { expand: "peerings" });
    expect(filter.location).toBe("West US");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/rg%201/");
    expect(url.searchParams.get("$expand")).toBe("peerings");
  });

  test("createOrUpdateRouteFilter sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleFilter, 201));
    const client = new OrchidClient({ fetch, subscriptionId: subscription });
    const created = await client.createOrUpdateRouteFilter(resourceGroup, filterName, { location: "West US" });
    expect(created.name).toBe(filterName);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US" });
  });

  test("updateRouteFilter patches and deleteRouteFilter accepts 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleFilter) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: subscription });
    await client.updateRouteFilter(resourceGroup, filterName, { tags: { key1: "value1" } });
    await client.deleteRouteFilter(resourceGroup, filterName);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("route filter rule CRUD reaches every rule path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 5 ? new Response(null, { status: 200 }) : json(sampleRule)
    );
    const client = new OrchidClient({ fetch, subscriptionId: subscription });
    await client.listRouteFilterRules(resourceGroup, filterName);
    await client.getRouteFilterRule(resourceGroup, filterName, ruleName);
    await client.createOrUpdateRouteFilterRule(resourceGroup, filterName, ruleName, {
      properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" },
    });
    await client.updateRouteFilterRule(resourceGroup, filterName, ruleName, { name: ruleName });
    await client.deleteRouteFilterRule(resourceGroup, filterName, ruleName);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    const base = `/subscriptions/${subscription}/resourceGroups/${resourceGroup}/providers/Microsoft.Network/routeFilters/${filterName}/routeFilterRules`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(base);
    expect(new URL(calls[4]?.url ?? "").pathname).toBe(`${base}/${ruleName}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: subscription, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRouteFilters()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: subscription, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRouteFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: subscription, maxRetries: 3 });
    await expect(client.getRouteFilter(resourceGroup, filterName)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: subscription, maxRetries: 0 });
    await expect(client.listRouteFilters()).rejects.toThrow("Malformed JSON response");
  });

  test("requires a subscription id before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listRouteFilters()).rejects.toThrow("subscriptionId is required");
    expect(calls).toHaveLength(0);
  });

  test("rejects unsafe base URLs and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: subscription, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listRouteFilters()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: subscription, maxRetries: 0 });
    await expect(client.listRouteFilters(undefined, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleFilter));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_get");
    if (!tool) {
      throw new Error("route_filters_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: subscription,
      resourceGroupName: resourceGroup,
      routeFilterName: filterName,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(filterName);
    expect(calls).toHaveLength(1);
  });

  test("route_filters_delete handler reports deletion", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("route_filters_delete", {
      subscriptionId: subscription,
      resourceGroupName: resourceGroup,
      routeFilterName: filterName,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"deleted":true}');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_filters_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_filters_list", { subscriptionId: subscription });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
    expect(server.name).toBe("apisguru-apis-azure.com-network-routefilter-2018-12-01-swagger");
  });
});
