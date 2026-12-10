import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LanguageClient,
  SDK_ENDPOINTS,
  createClient,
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

const BASE = "https://language.googleapis.com";

describe("endpoint manifest", () => {
  test("covers the five documents operations of the specification", () => {
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "language.documents.analyzeEntities",
      "language.documents.analyzeSentiment",
      "language.documents.annotateText",
      "language.documents.classifyText",
      "language.documents.moderateText",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.map((entry) => entry.path)).toEqual([
      "/v2/documents:analyzeEntities",
      "/v2/documents:analyzeSentiment",
      "/v2/documents:annotateText",
      "/v2/documents:classifyText",
      "/v2/documents:moderateText",
    ]);
  });
});

describe("LanguageClient", () => {
  test("analyzeSentiment posts the document body to the default base URL", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ documentSentiment: { magnitude: 1, score: 0.5 }, languageCode: "en" })
    );
    const client = new LanguageClient({ fetch });
    const result = await client.analyzeSentiment({
      document: { content: "I love it", type: "PLAIN_TEXT" },
    });
    expect(result.languageCode).toBe("en");
    expect(result.documentSentiment?.score).toBe(0.5);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v2/documents:analyzeSentiment`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      document: { content: "I love it", type: "PLAIN_TEXT" },
    });
  });

  test("analyzeEntities forwards common query parameters and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ entities: [], languageCode: "en" }));
    const client = createClient({ fetch, accessToken: "test-token" });
    await client.analyzeEntities(
      { document: { content: "Google", type: "PLAIN_TEXT" }, encodingType: "UTF8" },
      { query: { prettyPrint: true, quotaUser: "tester", key: "abc", alt: "json" } }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/documents:analyzeEntities");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
    expect(url.searchParams.get("key")).toBe("abc");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(JSON.parse(calls[0]?.body ?? "{}").encodingType).toBe("UTF8");
  });

  test("call() dispatches by operation id for annotateText, classifyText and moderateText", async () => {
    const { fetch, calls } = mockFetch((url) => json({ path: url.pathname }));
    const client = new LanguageClient({ fetch });
    await client.call("language.documents.annotateText", {
      body: { document: { content: "x", type: "HTML" }, features: { extractEntities: true } },
    });
    await client.call("language.documents.classifyText", {
      body: { document: { content: "x", type: "PLAIN_TEXT" } },
    });
    await client.call("language.documents.moderateText", {
      body: { document: { content: "x", type: "PLAIN_TEXT" } },
    });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v2/documents:annotateText",
      "/v2/documents:classifyText",
      "/v2/documents:moderateText",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("rejects unknown operations and unsupported protocols", () => {
    const client = new LanguageClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.endpoint("language.documents.nope")).toThrow("Unknown operation");
    expect(() => new LanguageClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new LanguageClient({ baseUrl: "https://example.test/language" }).buildUrl("/v2/x").toString()
    ).toBe("https://example.test/language/v2/x");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "rate" }, 429, { "Retry-After": "0" })
        : json({ languageCode: "en", categories: [] })
    );
    const client = new LanguageClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.classifyText({ document: { content: "x" } });
    expect(result.languageCode).toBe("en");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new LanguageClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .moderateText({ document: { content: "x" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: "missing" }, 404));
    const client = new LanguageClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.analyzeEntities({ document: { content: "x" } })).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new LanguageClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.analyzeSentiment({ document: { content: "x" } })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new LanguageClient({
        fetch,
        headers: { "X-Bad": "a\r\nInjected: 1" },
        maxRetries: 0,
      }).classifyText({ document: { content: "x" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new LanguageClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).classifyText({
        document: { content: "x" },
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new LanguageClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.classifyText({ document: { content: "x" } }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ document: { content: "hi" } }).success).toBe(true);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ categories: [{ name: "/Science", confidence: 0.9 }] })
    );
    const tools = createMcpTools(new LanguageClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "language.documents.classifyText");
    if (!tool) {
      throw new Error("classifyText tool missing");
    }
    const result = await tool.handler({ document: { content: "quantum", type: "PLAIN_TEXT" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"categories":[{"name":"/Science","confidence":0.9}]}');
    expect(calls[0]?.url).toBe(`${BASE}/v2/documents:classifyText`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      document: { content: "quantum", type: "PLAIN_TEXT" },
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new LanguageClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("analyze_sentiment", { document: { type: "PDF" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool("analyze_sentiment", { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("analyze_sentiment", { document: { content: "hi" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new LanguageClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-language-v2-openapi");
    expect(server.version).toBe("v2");
  });

  test("query parameters are forwarded and excluded from the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ entities: [] }));
    const tools = createMcpTools(new LanguageClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "language.documents.analyzeEntities");
    if (!tool) {
      throw new Error("analyzeEntities tool missing");
    }
    await tool.handler({
      document: { content: "Ada Lovelace", type: "PLAIN_TEXT" },
      query: { prettyPrint: false, fields: "entities" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("fields")).toBe("entities");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      document: { content: "Ada Lovelace", type: "PLAIN_TEXT" },
    });
  });
});
