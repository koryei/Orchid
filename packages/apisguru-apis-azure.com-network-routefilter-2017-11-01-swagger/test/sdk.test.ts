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

const filter = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName",
  location: "West US",
  name: "filterName",
  tags: { key1: "value1" },
  type: "Microsoft.Network/routeFilters",
  properties: { peerings: [], provisioningState: "Succeeded", rules: [] },
};

const rule = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName/routeFilterRules/ruleName",
  name: "ruleName",
  properties: {
    access: "Allow",
    communities: ["12076:5030"],
    provisioningState: "Succeeded",
    routeFilterRuleType: "Community",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 11 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters"
    );
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("RouteFilterRules_CreateOrUpdate");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("routeFiltersList hits the subscription-wide collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [filter] }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.routeFiltersList({ subscriptionId: "subid" });
    expect(result.value?.[0]?.name).toBe("filterName");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/routeFilters");
    expect(url.searchParams.get("api-version")).toBe("2017-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("routeFiltersListByResourceGroup encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root/" });
    await client.routeFiltersListByResourceGroup({ subscriptionId: "subid", resourceGroupName: "rg 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/root/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/routeFilters"
    );
  });

  test("routeFiltersGet forwards $expand and routeFiltersUpdate sends a PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json(filter));
    const client = new OrchidClient({ fetch });
    const got = await client.routeFiltersGet(
      { subscriptionId: "subid", resourceGroupName: "rg1", routeFilterName: "filterName" },
      { expand: "peerings" }
    );
    expect(got.location).toBe("West US");
    const getUrl = new URL(calls[0]?.url ?? "");
    expect(getUrl.searchParams.get("$expand")).toBe("peerings");

    await client.routeFiltersUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg1", routeFilterName: "filterName" },
      { tags: { a: "b" } }
    );
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.body).toBe("{\"tags\":{\"a\":\"b\"}}");
  });

  test("routeFiltersCreateOrUpdate PUTs and routeFiltersDelete resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, init, call) => {
      if (call === 1) return json(filter, 201);
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      return json({}, 500);
    });
    const client = new OrchidClient({ fetch });
    const created = await client.routeFiltersCreateOrUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg1", routeFilterName: "filterName" },
      { location: "West US" }
    );
    expect(created.name).toBe("filterName");
    expect(calls[0]?.method).toBe("PUT");
    await expect(
      client.routeFiltersDelete({ subscriptionId: "subid", resourceGroupName: "rg1", routeFilterName: "filterName" })
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("route filter rule methods cover list/get/put/patch/delete", async () => {
    const paths = { subscriptionId: "subid", resourceGroupName: "rg1", routeFilterName: "filterName" };
    const rulePaths = { ...paths, ruleName: "ruleName" };
    const { fetch, calls } = mockFetch(() => json(rule));
    const client = new OrchidClient({ fetch });
    await client.routeFilterRulesListByRouteFilter(paths);
    await client.routeFilterRulesGet(rulePaths);
    await client.routeFilterRulesCreateOrUpdate(rulePaths, {
      properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" },
    });
    await client.routeFilterRulesUpdate(rulePaths, {
      properties: { access: "Deny", communities: [], routeFilterRuleType: "Community" },
    });
    await client.routeFilterRulesDelete(rulePaths);
    expect(calls).toHaveLength(5);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName/routeFilterRules"
    );
    expect(new URL(calls[4]?.url ?? "").pathname.endsWith("/routeFilterRules/ruleName")).toBe(true);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeFiltersList({ subscriptionId: "subid" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeFiltersList({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.routeFiltersList({ subscriptionId: "subid" })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.routeFiltersList({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects non-http protocols and cross-origin URLs", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions")).toThrow("Unsupported protocol");

    const httpsClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => httpsClient.buildUrl("https://evil.test/subscriptions")).toThrow("URL origin mismatch");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.routeFiltersList({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [filter] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("filterName");
  });

  test("route_filters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_filters_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_filters_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("rule mutation tools accept strict bodies and return handler output", async () => {
    const { fetch, calls } = mockFetch(() => json(rule, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("route_filter_rules_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      ruleName: "ruleName",
      body: { properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" } },
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toContain("ruleName");
    expect(calls[0]?.method).toBe("PUT");

    const badBody = await server.callTool("route_filter_rules_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      ruleName: "ruleName",
      body: { properties: { access: "Maybe", communities: [] } },
    });
    expect(badBody.isError).toBe(true);
  });

  test("delete tools return a status envelope and unknown tools error", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("route_filters_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{\"status\":\"deleted\"}");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
