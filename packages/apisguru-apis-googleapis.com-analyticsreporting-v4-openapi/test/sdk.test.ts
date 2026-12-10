import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AnalyticsReportingClient,
  SDK_ENDPOINTS,
  createClient,
  toQueryRecord,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v4/reports:batchGet",
      "POST /v4/userActivity:search",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("AnalyticsReportingClient", () => {
  test("batchGetReports posts JSON to /v4/reports:batchGet", async () => {
    const response = { reports: [{ data: { rowCount: 2 } }], queryCost: 5 };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new AnalyticsReportingClient({ fetch });
    const result = await client.batchGetReports({
      reportRequests: [{ viewId: "123", metrics: [{ expression: "ga:users" }] }],
    });
    expect(result).toEqual(response);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://analyticsreporting.googleapis.com/v4/reports:batchGet");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      reportRequests: [{ viewId: "123", metrics: [{ expression: "ga:users" }] }],
    });
  });

  test("searchUserActivity forwards Google discovery query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ sessions: [], totalRows: 0 }));
    const client = createClient({ fetch });
    await client.searchUserActivity(
      { viewId: "999", user: { type: "USER_ID", userId: "u-1" }, pageSize: 25 },
      { key: "api-key", prettyPrint: true, alt: "json", dollarXgafv: "2", quotaUser: "qa" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v4/userActivity:search");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("quotaUser")).toBe("qa");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      viewId: "999",
      user: { type: "USER_ID", userId: "u-1" },
      pageSize: 25,
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json({ reports: [] })
    );
    const client = new AnalyticsReportingClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.batchGetReports()).resolves.toEqual({ reports: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new AnalyticsReportingClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchUserActivity({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "invalid credentials" }, 401));
    const client = new AnalyticsReportingClient({ fetch, maxRetries: 3 });
    await expect(client.batchGetReports()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AnalyticsReportingClient({ fetch, maxRetries: 0 });
    await expect(client.searchUserActivity()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new AnalyticsReportingClient({
      fetch,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
    });
    await expect(client.batchGetReports()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AnalyticsReportingClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.batchGetReports({}, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and never escapes the configured origin", () => {
    const ftp = new AnalyticsReportingClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/v4/reports:batchGet")).toThrow("Unsupported protocol");
    const proto = new AnalyticsReportingClient({ baseUrl: "https://example.test/api" });
    const url = proto.buildUrl("//evil.test/v4/reports:batchGet");
    expect(url.origin).toBe("https://example.test");
    expect(url.hostname).toBe("example.test");
    expect(url.pathname.startsWith("/api/")).toBe(true);
  });

  test("toQueryRecord maps typed parameters onto wire names and drops empties", () => {
    expect(toQueryRecord()).toEqual({
      "$.xgafv": undefined,
      access_token: undefined,
      alt: undefined,
      callback: undefined,
      fields: undefined,
      key: undefined,
      oauth_token: undefined,
      prettyPrint: undefined,
      quotaUser: undefined,
      upload_protocol: undefined,
      uploadType: undefined,
    });
    const client = new AnalyticsReportingClient({ baseUrl: "https://example.test" });
    const url = client.buildUrl("/v4/reports:batchGet", toQueryRecord({ accessToken: "t", prettyPrint: false }));
    expect(url.searchParams.get("access_token")).toBe("t");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.has("key")).toBe(false);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v4/reports:batchGet",
      "POST /v4/userActivity:search",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("reports_batch_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ reports: [{ data: { rowCount: 1 } }] }));
    const tools = createMcpTools(new AnalyticsReportingClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "reports_batch_get");
    if (!tool) {
      throw new Error("reports_batch_get tool missing");
    }
    const result = await tool.handler({ reportRequests: [{ viewId: "1" }], params: { key: "k" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"reports":[{"data":{"rowCount":1}}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k");
  });

  test("user_activity_search validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new AnalyticsReportingClient({ fetch }));
    const invalid = await server.callTool("user_activity_search", { pageSize: "many" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("user_activity_search", { viewId: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new AnalyticsReportingClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
