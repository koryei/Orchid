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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const accountsPayload = {
  kind: "analytics#accounts",
  username: "analyst@example.com",
  totalResults: 1,
  itemsPerPage: 1,
  items: [{ id: "123456", name: "Example Account", kind: "analytics#account" }],
};

const dataPayload = {
  kind: "analytics#gaData",
  id: "https://www.googleapis.com/analytics/v2.4/data?ids=ga:123",
  containsSampledData: false,
  columnHeaders: [{ name: "ga:sessions", columnType: "METRIC", dataType: "INTEGER" }],
  totalsForAllResults: { "ga:sessions": "42" },
  rows: [["42"]],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /data",
      "GET /management/accounts",
      "GET /management/accounts/{accountId}/webproperties",
      "GET /management/accounts/{accountId}/webproperties/{webPropertyId}/profiles",
      "GET /management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals",
      "GET /management/segments",
    ]);
    expect(
      SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)
    ).toBe(true);
  });
});

describe("AnalyticsClient", () => {
  test("listAccounts hits /management/accounts with paging query params", async () => {
    const { fetch, calls } = mockFetch(() => json(accountsPayload));
    const client = new AnalyticsClient({ fetch });
    const accounts = await client.listAccounts({ "max-results": 10, "start-index": 2 });
    expect(accounts.totalResults).toBe(1);
    expect(accounts.items?.[0]).toEqual({
      id: "123456",
      name: "Example Account",
      kind: "analytics#account",
    });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe("/analytics/v2.4/management/accounts");
    expect(url.searchParams.get("max-results")).toBe("10");
    expect(url.searchParams.get("start-index")).toBe("2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getData forwards required reporting parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(dataPayload));
    const client = createClient({ fetch });
    const feed = await client.getData({
      ids: "ga:123",
      "start-date": "2024-01-01",
      "end-date": "2024-01-31",
      metrics: "ga:sessions",
      dimensions: "ga:browser",
      sort: "-ga:sessions",
    });
    expect(feed.containsSampledData).toBe(false);
    expect(feed.rows).toEqual([["42"]]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/analytics/v2.4/data");
    expect(url.searchParams.get("ids")).toBe("ga:123");
    expect(url.searchParams.get("start-date")).toBe("2024-01-01");
    expect(url.searchParams.get("end-date")).toBe("2024-01-31");
    expect(url.searchParams.get("metrics")).toBe("ga:sessions");
    expect(url.searchParams.get("dimensions")).toBe("ga:browser");
    expect(url.searchParams.get("sort")).toBe("-ga:sessions");
  });

  test("nested management collections resolve their path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(accountsPayload));
    const client = new AnalyticsClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listWebProperties({ accountId: "123456" });
    await client.listProfiles({ accountId: "123456", webPropertyId: "UA-1-1" });
    await client.listGoals({
      accountId: "123456",
      webPropertyId: "UA-1-1",
      profileId: "7654321",
    });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/api/management/accounts/123456/webproperties",
      "/api/management/accounts/123456/webproperties/UA-1-1/profiles",
      "/api/management/accounts/123456/webproperties/UA-1-1/profiles/7654321/goals",
    ]);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://example.test");
  });

  test("listSegments encodes the ~all wildcard identifier", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ kind: "analytics#segments", items: [{ id: "gaid::-1" }] })
    );
    const client = new AnalyticsClient({ fetch });
    const segments = await client.listSegments();
    expect(segments.items).toEqual([{ id: "gaid::-1" }]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/analytics/v2.4/management/segments");
  });

  test("accepts the ~all wildcard and rejects path traversal", async () => {
    const { fetch, calls } = mockFetch(() => json(accountsPayload));
    const client = new AnalyticsClient({ fetch });
    await client.listProfiles({ accountId: "~all", webPropertyId: "~all" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/analytics/v2.4/management/accounts/~all/webproperties/~all/profiles"
    );
    await expect(client.listWebProperties({ accountId: "../secret" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.listWebProperties({ accountId: "a/b" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() =>
      client.buildUrl("/management/accounts/{accountId}/webproperties", {})
    ).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols", () => {
    expect(() =>
      new AnalyticsClient({ baseUrl: "ftp://example.test" }).buildUrl("/data")
    ).toThrow("Unsupported protocol");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "rate limit" } }, 429, { "Retry-After": "0" })
        : json(accountsPayload)
    );
    const client = new AnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listAccounts();
    expect(result.totalResults).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new AnalyticsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAccounts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad request" } }, 400));
    const client = new AnalyticsClient({ fetch, maxRetries: 3 });
    await expect(
      client.getData({ ids: "ga:1", "start-date": "2024-01-01", "end-date": "2024-01-02", metrics: "ga:sessions" })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AnalyticsClient({ fetch, maxRetries: 0 });
    await expect(client.listSegments()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new AnalyticsClient({
      fetch: mockFetch(() => json(accountsPayload)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listAccounts()).rejects.toThrow("Invalid CRLF sequence in header value");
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
    const client = new AnalyticsClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.listAccounts({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("analytics_management_accounts_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(accountsPayload));
    const tools = createMcpTools(new AnalyticsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "analytics_management_accounts_list");
    if (!tool) {
      throw new Error("analytics_management_accounts_list tool missing");
    }
    const result = await tool.handler({ "max-results": 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "")).toEqual(accountsPayload);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("max-results")).toBe("5");
  });

  test("analytics_data_get validates required parameters before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(dataPayload));
    const server = createMcpServer(new AnalyticsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("analytics_data_get", { ids: "ga:123" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("analytics_data_get", {
      ids: "ga:123",
      "start-date": "2024-01-01",
      "end-date": "2024-01-02",
      metrics: "ga:sessions",
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "").totalsForAllResults).toEqual({
      "ga:sessions": "42",
    });
  });

  test("analytics_management_goals_list reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 401));
    const server = createMcpServer(new AnalyticsClient({ fetch, maxRetries: 0 }));
    const injected = await server.callTool("analytics_management_goals_list", {
      accountId: "1",
      webPropertyId: "../secret",
      profileId: "2",
    });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("analytics_management_goals_list", {
      accountId: "1",
      webPropertyId: "UA-1-1",
      profileId: "2",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new AnalyticsClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-analytics-v2.4-openapi");
  });
});
