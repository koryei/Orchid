import { describe, expect, test } from "bun:test";
import {
  AnalyticsClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

describe("SDK endpoint manifest", () => {
  test("covers all 88 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(88);
    const unique = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(unique.size).toBe(88);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/data/ga",
      operationId: "analytics.data.ga.get",
    });
  });
});

describe("AnalyticsClient", () => {
  test("accountsList hits /management/accounts and decodes the collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "analytics#accounts", totalResults: 1 }));
    const client = new AnalyticsClient({ fetch });
    const result = await client.accountsList({ "max-results": 10 });
    expect(result.kind).toBe("analytics#accounts");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://analytics.googleapis.com/analytics/v3/management/accounts?max-results=10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("gaGet forwards the required reporting query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "analytics#gaData", totalResults: 2 }));
    const client = createClient({ fetch });
    const data = await client.gaGet({
      ids: "ga:12345",
      "start-date": "7daysAgo",
      "end-date": "today",
      metrics: "ga:sessions,ga:pageviews",
      dimensions: "ga:browser",
    });
    expect(data.totalResults).toBe(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/analytics/v3/data/ga");
    expect(url.searchParams.get("ids")).toBe("ga:12345");
    expect(url.searchParams.get("metrics")).toBe("ga:sessions,ga:pageviews");
    expect(url.searchParams.get("dimensions")).toBe("ga:browser");
  });

  test("filtersInsert posts the JSON body to the account filter collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "filter-1", name: "Exclude bots" }));
    const client = new AnalyticsClient({ fetch });
    const created = await client.filtersInsert("111", { name: "Exclude bots" });
    expect(created.id).toBe("filter-1");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/analytics/v3/management/accounts/111/filters");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Exclude bots" });
  });

  test("profilesGet resolves nested path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "42", name: "All traffic" }));
    const client = new AnalyticsClient({ fetch });
    const profile = await client.profilesGet("111", "UA-111-1", "42");
    expect(profile.id).toBe("42");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/analytics/v3/management/accounts/111/webproperties/UA-111-1/profiles/42"
    );
  });

  test("invoke dispatches any operation id with path, query and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new AnalyticsClient({ fetch });
    const result = await client.invoke<{ ok: boolean }>("analytics.management.goals.patch", {
      path: { accountId: "1", webPropertyId: "UA-1-1", profileId: "2", goalId: "3" },
      query: { alt: "json" },
      body: { active: true },
    });
    expect(result.ok).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("alt")).toBe("json");
    expect(() => client.endpoint("nope")).toThrow("Unknown operationId: nope");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new AnalyticsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.profilesGet("../secret", "UA-1-1", "2")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.profilesGet("a/b", "UA-1-1", "2")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/metadata/{reportType}/columns", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols", () => {
    expect(() => new AnalyticsClient({ baseUrl: "ftp://example.test" }).buildUrl("/data/ga")).toThrow(
      "Unsupported protocol"
    );
    const client = new AnalyticsClient({ baseUrl: "https://example.test/analytics/v3" });
    expect(client.buildUrl("/data/ga").toString()).toBe("https://example.test/analytics/v3/data/ga");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new AnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.segmentsList()).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new AnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.accountsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new AnalyticsClient({ fetch, maxRetries: 3 });
    await expect(client.metadataColumnsList("ga")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AnalyticsClient({ fetch, maxRetries: 0 });
    await expect(client.accountsList()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new AnalyticsClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.accountsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new AnalyticsClient({
      fetch: mockFetch(() => json({ items: [] })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.accountsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("accounts_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ kind: "analytics#accounts", items: [] }));
    const tools = createMcpTools(new AnalyticsClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "analytics.management.accounts.list");
    if (!tool) {
      throw new Error("accounts list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"kind\":\"analytics#accounts\",\"items\":[]}");
  });

  test("profiles_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new AnalyticsClient({ fetch, maxRetries: 0 }));
    const toolName = "analytics_management_profiles_get";
    const invalid = await server.callTool(toolName, { path: { accountId: "1" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool(toolName, {
      path: { accountId: "1", webPropertyId: "UA-1-1", profileId: "../secret" },
    });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool(toolName, {
      path: { accountId: "1", webPropertyId: "UA-1-1", profileId: "2" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new AnalyticsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-analytics-v3-openapi");
    expect(server.version).toBe("v3");
  });
});
