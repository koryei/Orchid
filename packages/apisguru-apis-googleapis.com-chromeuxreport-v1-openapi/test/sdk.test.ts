import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ChromeUxReportClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type QueryResponse,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1/records:queryRecord",
      "POST /v1/records:queryHistoryRecord",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("chromeuxreport.records."))).toBe(true);
  });
});

describe("ChromeUxReportClient", () => {
  test("queryRecord posts JSON to the documented path and decodes the record", async () => {
    const payload: QueryResponse = {
      record: {
        key: { origin: "https://example.com", formFactor: "PHONE" },
        metrics: { largest_contentful_paint: { percentiles: { p75: 2500 } } },
        collectionPeriod: {
          firstDate: { year: 2024, month: 1, day: 1 },
          lastDate: { year: 2024, month: 1, day: 31 },
        },
      },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ChromeUxReportClient({ fetch });
    const result = await client.queryRecord({ origin: "https://example.com", formFactor: "PHONE" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://chromeuxreport.googleapis.com/v1/records:queryRecord");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      origin: "https://example.com",
      formFactor: "PHONE",
    });
  });

  test("queryHistoryRecord forwards the api key and common query parameters", async () => {
    const payload = { record: { collectionPeriods: [], metrics: {} } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.queryHistoryRecord(
      { url: "https://example.com/", metrics: ["first_contentful_paint"] },
      { prettyPrint: true, alt: "json", xgafv: "2", fields: "record" }
    );
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/records:queryHistoryRecord");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("fields")).toBe("record");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      url: "https://example.com/",
      metrics: ["first_contentful_paint"],
    });
  });

  test("honours a custom base URL and sends the bearer token header", async () => {
    const { fetch, calls } = mockFetch(() => json({ record: {} }));
    const client = new ChromeUxReportClient({
      fetch,
      baseUrl: "https://example.test/crux/",
      accessToken: "secret-token",
      headers: { "X-Trace": "abc" },
    });
    await client.queryRecord({ origin: "https://example.com" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/crux/v1/records:queryRecord");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ record: {} })
    );
    const client = new ChromeUxReportClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.queryRecord()).resolves.toEqual({ record: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new ChromeUxReportClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.queryHistoryRecord().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 403));
    const client = new ChromeUxReportClient({ fetch, maxRetries: 3 });
    await expect(client.queryRecord()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ChromeUxReportClient({ fetch, maxRetries: 0 });
    await expect(client.queryHistoryRecord()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ChromeUxReportClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.queryRecord({}, undefined, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new ChromeUxReportClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/records:queryRecord")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new ChromeUxReportClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.queryRecord()).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /v1/records:queryRecord", "POST /v1/records:queryHistoryRecord"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("query_record handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ record: { key: { origin: "https://example.com" } } }));
    const tools = createMcpTools(new ChromeUxReportClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "query_record");
    if (!tool) {
      throw new Error("query_record tool missing");
    }
    const result = await tool.handler({ origin: "https://example.com", formFactor: "DESKTOP" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      record: { key: { origin: "https://example.com" } },
    });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      origin: "https://example.com",
      formFactor: "DESKTOP",
    });
  });

  test("query_history_record handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new ChromeUxReportClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("query_history_record", { formFactor: "WATCH" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("query_history_record", { url: "https://example.com/" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new ChromeUxReportClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-googleapis.com-chromeuxreport-v1-openapi");
  });
});
