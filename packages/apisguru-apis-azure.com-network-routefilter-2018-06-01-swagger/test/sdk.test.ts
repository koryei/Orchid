import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RouteFilterClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const FILTER = "filterName";
const RULE = "ruleName";

const filterBody = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeFilters/${FILTER}`,
  location: "West US",
  name: FILTER,
  properties: { provisioningState: "Succeeded", rules: [] },
};

const ruleBody = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeFilters/${FILTER}/routeFilterRules/${RULE}`,
  name: RULE,
  properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" },
};

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}"
    );
    expect(new Set(keys).size).toBe(11);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RouteFilterClient", () => {
  test("list builds the subscription path with api-version and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [filterBody] }));
    const client = new RouteFilterClient({ fetch, accessToken: "token-1" });
    const result = await client.list(SUB);
    expect(result.value?.[0]?.name).toBe(FILTER);
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("GET");
    expect(call.url.origin).toBe("https://management.azure.com");
    expect(call.url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/routeFilters`);
    expect(call.url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByResourceGroup(SUB, "rg 1/odd");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201%2Fodd/providers/Microsoft.Network/routeFilters`
    );
  });

  test("get forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(filterBody));
    const client = new RouteFilterClient({ fetch });
    const filter = await client.get(SUB, RG, FILTER, "peerings");
    expect(filter.location).toBe("West US");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.url.searchParams.get("$expand")).toBe("peerings");
    expect(call.url.pathname.endsWith(`/routeFilters/${FILTER}`)).toBe(true);
  });

  test("createOrUpdate PUTs a JSON body and update PATCHes it", async () => {
    const { fetch, calls } = mockFetch(() => json(filterBody));
    const client = new RouteFilterClient({ fetch });
    await client.createOrUpdate(SUB, RG, FILTER, { location: "West US", tags: { key1: "value1" } });
    await client.update(SUB, RG, FILTER, { tags: { key1: "value2" } });
    const put = calls[0];
    const patch = calls[1];
    if (!put || !patch) throw new Error("calls missing");
    expect(put.method).toBe("PUT");
    expect(put.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(put.body ?? "{}")).toEqual({ location: "West US", tags: { key1: "value1" } });
    expect(patch.method).toBe("PATCH");
    expect(JSON.parse(patch.body ?? "{}")).toEqual({ tags: { key1: "value2" } });
  });

  test("delete tolerates an empty 200 body and polls 202 long-running operations", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return new Response("", { status: 200 });
      if (call === 2) {
        return new Response("", {
          status: 202,
          headers: { "Azure-AsyncOperation": "https://management.azure.com/operations/1" },
        });
      }
      if (call === 3) return new Response("", { status: 202 });
      return json({ status: "Succeeded" });
    });
    const client = new RouteFilterClient({ fetch, pollIntervalMs: 1, maxPolls: 5 });
    await expect(client.delete(SUB, RG, FILTER)).resolves.toBeUndefined();
    await client.delete(SUB, RG, FILTER);
    expect(calls).toHaveLength(4);
    const poll = calls[3];
    if (!poll) throw new Error("poll missing");
    expect(poll.url.pathname).toBe("/operations/1");
  });

  test("rule operations cover list, get, create, update and delete", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/routeFilterRules")) return json({ value: [ruleBody] });
      return json(ruleBody);
    });
    const client = new RouteFilterClient({ fetch });
    const listed = await client.listRules(SUB, RG, FILTER);
    expect(listed.value?.[0]?.name).toBe(RULE);
    await client.getRule(SUB, RG, FILTER, RULE);
    await client.createOrUpdateRule(SUB, RG, FILTER, RULE, {
      properties: { access: "Allow", routeFilterRuleType: "Community", communities: ["12076:5030"] },
    });
    await client.updateRule(SUB, RG, FILTER, RULE, {
      properties: { access: "Deny", routeFilterRuleType: "Community", communities: ["12076:5040"] },
    });
    await client.deleteRule(SUB, RG, FILTER, RULE);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(filterBody)
    );
    const client = new RouteFilterClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(SUB, RG, FILTER)).resolves.toEqual(filterBody);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new RouteFilterClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(SUB, RG, FILTER).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new RouteFilterClient({ fetch, maxRetries: 3 });
    await expect(client.list(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RouteFilterClient({ fetch, maxRetries: 0 });
    await expect(client.list(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new RouteFilterClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/routeFilters")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new RouteFilterClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.list(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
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
    const { fetch } = mockFetch(() => json({ value: [filterBody] }));
    const tools = createMcpTools(new RouteFilterClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) throw new Error("route_filters_list tool missing");
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [filterBody] });
  });

  test("route_filter_rules_delete handler deletes and reports empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const server = createMcpServer(new RouteFilterClient({ fetch }));
    const result = await server.callTool("route_filter_rules_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeFilterName: FILTER,
      ruleName: RULE,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new RouteFilterClient({ fetch }));
    const invalid = await server.callTool("route_filters_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_filters_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeFilterName: FILTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new RouteFilterClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
