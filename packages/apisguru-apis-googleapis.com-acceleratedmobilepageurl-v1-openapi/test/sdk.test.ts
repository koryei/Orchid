import { describe, expect, test } from "bun:test";
import {
  AmpUrlClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type BatchGetAmpUrlsResponse,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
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
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /v1/ampUrls:batchGet"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("acceleratedmobilepageurl.ampUrls.batchGet");
  });
});

describe("AmpUrlClient", () => {
  test("batchGetAmpUrls POSTs the request body and decodes the response", async () => {
    const payload: BatchGetAmpUrlsResponse = {
      ampUrls: [
        {
          originalUrl: "https://example.com/a",
          ampUrl: "https://example.com/a/amp",
          cdnAmpUrl: "https://cdn.example.com/a",
        },
      ],
      urlErrors: [{ originalUrl: "https://example.com/b", errorCode: "NO_AMP_URL" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AmpUrlClient({ fetch });
    const result = await client.batchGetAmpUrls({
      urls: ["https://example.com/a", "https://example.com/b"],
      lookupStrategy: "FETCH_LIVE_DOC",
    });

    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://acceleratedmobilepageurl.googleapis.com/v1/ampUrls:batchGet");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      urls: ["https://example.com/a", "https://example.com/b"],
      lookupStrategy: "FETCH_LIVE_DOC",
    });
  });

  test("forwards API-wide query parameters including the configured key", async () => {
    const { fetch, calls } = mockFetch(() => json({ ampUrls: [] }));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "client-token" });
    await client.batchGetAmpUrls(
      { urls: ["https://example.com/a"] },
      { alt: "json", prettyPrint: true, quotaUser: "quota-a", xgafv: "2" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/ampUrls:batchGet");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("access_token")).toBe("client-token");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-a");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("honours a custom base URL and per-call key override", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AmpUrlClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.batchGetAmpUrls({ urls: [] }, { key: "call-key", fields: "ampUrls" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/ampUrls:batchGet");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(url.searchParams.get("fields")).toBe("ampUrls");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" })
        : json({ ampUrls: [] })
    );
    const client = new AmpUrlClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.batchGetAmpUrls({ urls: ["https://example.com/a"] })).resolves.toEqual({
      ampUrls: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "backend down" } }, 503));
    const client = new AmpUrlClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.batchGetAmpUrls({ urls: [] }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "backend down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 400));
    const client = new AmpUrlClient({ fetch, maxRetries: 3 });
    await expect(client.batchGetAmpUrls({ urls: [] })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AmpUrlClient({ fetch, maxRetries: 0 });
    await expect(client.batchGetAmpUrls({ urls: [] })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AmpUrlClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.batchGetAmpUrls({ urls: [] }, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new AmpUrlClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/ampUrls:batchGet")).toThrow("Unsupported protocol");
    const sameOrigin = new AmpUrlClient({ baseUrl: "https://example.test" });
    expect(() => sameOrigin.buildUrl("//evil.test/v1/ampUrls:batchGet")).toThrow("origin mismatch");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new AmpUrlClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.batchGetAmpUrls({ urls: [] })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v1/ampUrls:batchGet",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(
        tool.inputSchema.safeParse({ urls: Array.from({ length: 51 }, () => "https://x.test") }).success
      ).toBe(false);
    }
  });

  test("amp_urls_batch_get handler executes the SDK call", async () => {
    const response: BatchGetAmpUrlsResponse = {
      ampUrls: [{ originalUrl: "https://example.com/a", ampUrl: "https://example.com/a/amp" }],
    };
    const { fetch, calls } = mockFetch(() => json(response));
    const tools = createMcpTools(new AmpUrlClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "amp_urls_batch_get");
    if (!tool) {
      throw new Error("amp_urls_batch_get tool missing");
    }
    const result = await tool.handler({
      urls: ["https://example.com/a"],
      lookupStrategy: "IN_INDEX_DOC",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(response);
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      urls: ["https://example.com/a"],
      lookupStrategy: "IN_INDEX_DOC",
    });
  });

  test("handler reports validation failures and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new AmpUrlClient({ fetch }));
    const invalid = await server.callTool("amp_urls_batch_get", { urls: "not-an-array" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("amp_urls_batch_get", { urls: ["https://example.com/a"] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new AmpUrlClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-googleapis.com-acceleratedmobilepageurl-v1-openapi");
    expect(server.version).toBe("0.0.1");
  });
});
