import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  FILTER,
  FILTER_LIST,
  FILTER_NAME,
  FILTER_PARAMS,
  FILTER_PATH,
  RESOURCE_GROUP,
  RULE,
  RULE_LIST,
  RULE_NAME,
  RULE_PARAMS,
  RULE_PATH,
  SUB_ID,
  SUBSCRIPTION_BASE,
  TEMPLATES,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATES.subscriptionFilters}`,
      `GET ${TEMPLATES.resourceGroupFilters}`,
      `DELETE ${TEMPLATES.filter}`,
      `GET ${TEMPLATES.filter}`,
      `PATCH ${TEMPLATES.filter}`,
      `PUT ${TEMPLATES.filter}`,
      `GET ${TEMPLATES.rules}`,
      `DELETE ${TEMPLATES.rule}`,
      `GET ${TEMPLATES.rule}`,
      `PATCH ${TEMPLATES.rule}`,
      `PUT ${TEMPLATES.rule}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("routeFiltersList hits the subscription scope with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.routeFiltersList({ subscriptionId: SUB_ID });
    expect(result).toEqual(FILTER_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${SUBSCRIPTION_BASE}/providers/Microsoft.Network/routeFilters`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("routeFiltersListByResourceGroup targets the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.routeFiltersListByResourceGroup({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP });
    expect(result).toEqual(FILTER_LIST);
    expect(calls[0]?.url.pathname).toBe(
      `${SUBSCRIPTION_BASE}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters`
    );
  });

  test("routeFiltersGet interpolates path parameters and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 200, { ETag: '"abc"' }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.routeFiltersGet({ ...FILTER_PARAMS, expand: "peerings" });
    expect(result).toEqual(FILTER);
    expect(calls[0]?.url.pathname).toBe(FILTER_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("peerings");
    expect(calls[0]?.method).toBe("GET");
  });

  test("routeFiltersCreateOrUpdate sends a JSON PUT body and accepts 201 Created", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const client = new OrchidClient({ fetch });
    const payload = { location: "West US", properties: { rules: [] } };
    const result = await client.routeFiltersCreateOrUpdate({ ...FILTER_PARAMS, body: payload });
    expect(result.id).toBe(FILTER.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("routeFiltersUpdate issues a PATCH with the patch payload", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER));
    const client = new OrchidClient({ fetch });
    const payload = { tags: { key1: "value1" } };
    const result = await client.routeFiltersUpdate({ ...FILTER_PARAMS, body: payload });
    expect(result.name).toBe(FILTER_NAME);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("routeFiltersDelete returns void for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.routeFiltersDelete(FILTER_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(FILTER_PATH);
  });

  test("routeFilterRulesListByRouteFilter returns the rule collection", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE_LIST));
    const client = createClient({ fetch });
    const result = await client.routeFilterRulesListByRouteFilter(FILTER_PARAMS);
    expect(result).toEqual(RULE_LIST);
    expect(calls[0]?.url.pathname).toBe(`${FILTER_PATH}/routeFilterRules`);
  });

  test("routeFilterRulesGet, routeFilterRulesUpdate and routeFilterRulesCreateOrUpdate round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "PATCH") {
        return json({ ...RULE, name: "patched" });
      }
      if (init?.method === "PUT") {
        return json({ ...RULE, name: "created" }, 201);
      }
      return json(RULE);
    });
    const client = new OrchidClient({ fetch });
    const fetched = await client.routeFilterRulesGet(RULE_PARAMS);
    expect(fetched.name).toBe(RULE_NAME);
    const patched = await client.routeFilterRulesUpdate({
      ...RULE_PARAMS,
      body: { properties: { access: "Deny", communities: ["12076:5010"], routeFilterRuleType: "Community" } },
    });
    expect(patched.name).toBe("patched");
    const created = await client.routeFilterRulesCreateOrUpdate({
      ...RULE_PARAMS,
      body: {
        location: "West US",
        properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" },
      },
    });
    expect(created.name).toBe("created");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT"]);
    expect(calls[0]?.url.pathname).toBe(RULE_PATH);
  });

  test("routeFilterRulesDelete returns void for a 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.routeFilterRulesDelete(RULE_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(RULE_PATH);
  });

  test("resolves a function access token lazily on every request", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.routeFiltersList({ subscriptionId: SUB_ID });
    await client.routeFiltersList({ subscriptionId: SUB_ID });
    expect(refreshes).toBe(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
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
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeFiltersList({ subscriptionId: SUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "404" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.routeFiltersGet(FILTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeFiltersList({ subscriptionId: SUB_ID })).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(TEMPLATES.filter, { subscriptionId: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(TEMPLATES.filter, {})).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATES.rules)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(FILTER_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.routeFiltersList({ subscriptionId: SUB_ID })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.routeFiltersList({ subscriptionId: SUB_ID }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${TEMPLATES.subscriptionFilters}`,
      `GET ${TEMPLATES.resourceGroupFilters}`,
      `DELETE ${TEMPLATES.filter}`,
      `GET ${TEMPLATES.filter}`,
      `PATCH ${TEMPLATES.filter}`,
      `PUT ${TEMPLATES.filter}`,
      `GET ${TEMPLATES.rules}`,
      `DELETE ${TEMPLATES.rule}`,
      `GET ${TEMPLATES.rule}`,
      `PATCH ${TEMPLATES.rule}`,
      `PUT ${TEMPLATES.rule}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_filters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(FILTER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_filters_list");
    if (!tool) {
      throw new Error("route_filters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FILTER_LIST));
  });

  test("route_filters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_filters_get", { ...FILTER_PARAMS, routeFilterName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_filters_get", FILTER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("route_filters_create_or_update, route_filters_update and route_filters_delete round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return json(FILTER);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("route_filters_create_or_update", {
      ...FILTER_PARAMS,
      body: { location: "West US", properties: { rules: [] } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(FILTER_NAME);
    const patched = await server.callTool("route_filters_update", {
      ...FILTER_PARAMS,
      body: { tags: { key1: "value1" } },
    });
    expect(patched.isError).toBeUndefined();
    const deleted = await server.callTool("route_filters_delete", FILTER_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("route filter rule tools hit their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (init?.method === "PUT" || init?.method === "PATCH") {
        return json(RULE);
      }
      return json(calls.at(-1)?.url.pathname.endsWith("/routeFilterRules") ? RULE_LIST : RULE);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("route_filter_rules_list_by_route_filter", FILTER_PARAMS);
    expect(listed.isError).toBeUndefined();
    const fetched = await server.callTool("route_filter_rules_get", RULE_PARAMS);
    expect(fetched.isError).toBeUndefined();
    const upserted = await server.callTool("route_filter_rules_create_or_update", {
      ...RULE_PARAMS,
      body: {
        location: "West US",
        properties: { access: "Allow", communities: ["12076:5030"], routeFilterRuleType: "Community" },
      },
    });
    expect(upserted.isError).toBeUndefined();
    const updated = await server.callTool("route_filter_rules_update", {
      ...RULE_PARAMS,
      body: { properties: { access: "Deny", communities: ["12076:5010"], routeFilterRuleType: "Community" } },
    });
    expect(updated.isError).toBeUndefined();
    const removed = await server.callTool("route_filter_rules_delete", RULE_PARAMS);
    expect(removed.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${FILTER_PATH}/routeFilterRules`,
      RULE_PATH,
      RULE_PATH,
      RULE_PATH,
      RULE_PATH,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
