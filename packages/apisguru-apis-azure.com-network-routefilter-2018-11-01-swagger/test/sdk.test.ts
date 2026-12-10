import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const FILTER_ID =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName";
const RULE_ID = `${FILTER_ID}/routeFilterRules/ruleName`;

const filterDoc = {
  name: "filterName",
  id: FILTER_ID,
  location: "West US",
  type: "Microsoft.Network/routeFilters",
  tags: { key1: "value1" },
  properties: { provisioningState: "Succeeded", peerings: [], rules: [] },
};

const ruleDoc = {
  name: "ruleName",
  id: RULE_ID,
  properties: {
    access: "Allow",
    communities: ["12076:5030", "12076:5040"],
    provisioningState: "Succeeded",
    routeFilterRuleType: "Community",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 11 OpenAPI operations with unique keys", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(11);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient route filters", () => {
  test("listRouteFilters hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [filterDoc] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listRouteFilters({ subscriptionId: "subid" });
    expect(result.value?.[0]?.name).toBe("filterName");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/routeFilters");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRouteFiltersByResourceGroup honours a custom base URL and api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/", apiVersion: "2020-01-01" });
    await client.listRouteFiltersByResourceGroup({ subscriptionId: "subid", resourceGroupName: "rg1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/api/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeFilters"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getRouteFilter forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(filterDoc));
    const client = new OrchidClient({ fetch });
    const result = await client.getRouteFilter({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      expand: "peerings",
    });
    expect(result.location).toBe("West US");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(FILTER_ID);
    expect(url.searchParams.get("$expand")).toBe("peerings");
  });

  test("createOrUpdateRouteFilter PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(filterDoc));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateRouteFilter({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      body: { location: "West US", tags: { key1: "value1" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US", tags: { key1: "value1" } });
  });

  test("updateRouteFilter PATCHes and deleteRouteFilter DELETEs", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(filterDoc)
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.updateRouteFilter({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      body: { tags: { a: "b" } },
    });
    expect(updated.name).toBe("filterName");
    await client.deleteRouteFilter({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });
});

describe("OrchidClient route filter rules", () => {
  test("listRouteFilterRules hits the nested collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ruleDoc] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listRouteFilterRules({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${FILTER_ID}/routeFilterRules`);
  });

  test("getRouteFilterRule targets the rule path", async () => {
    const { fetch, calls } = mockFetch(() => json(ruleDoc));
    const client = new OrchidClient({ fetch });
    const rule = await client.getRouteFilterRule({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      ruleName: "ruleName",
    });
    expect(rule.properties?.communities).toEqual(["12076:5030", "12076:5040"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(RULE_ID);
  });

  test("createOrUpdateRouteFilterRule and updateRouteFilterRule send bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(ruleDoc));
    const client = new OrchidClient({ fetch });
    const scope = {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      ruleName: "ruleName",
    };
    await client.createOrUpdateRouteFilterRule({
      ...scope,
      body: { properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" } },
    });
    await client.updateRouteFilterRule({ ...scope, body: { properties: { access: "Deny" } } });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { access: "Deny" } });
  });

  test("deleteRouteFilterRule resolves on 202 without a status URL", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, pollDelayMs: 0 });
    await client.deleteRouteFilterRule({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      ruleName: "ruleName",
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRouteFilters({ subscriptionId: "subid" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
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

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listRouteFilters({ subscriptionId: "subid" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRouteFilters({ subscriptionId: "subid" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listRouteFilters({ subscriptionId: "subid" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(11);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [filterDoc] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "route_filters_list");
    if (!entry) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await entry.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [filterDoc] });
  });

  test("route_filters_create_or_update validates input and maps HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_filters_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      body: { tags: { a: "b" } },
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("route_filters_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      body: { location: "West US" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("route_filter_rules_get and delete handlers reach the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(ruleDoc)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const scope = {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      ruleName: "ruleName",
    };
    const got = await server.callTool("route_filter_rules_get", scope);
    expect(got.isError).toBeUndefined();
    expect(JSON.parse(got.content[0]?.text ?? "{}").name).toBe("ruleName");

    const deleted = await server.callTool("route_filter_rules_delete", scope);
    expect(deleted.isError).toBeUndefined();
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true, ruleName: "ruleName" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
