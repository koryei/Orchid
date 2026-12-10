import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LanguageClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
const DOCUMENT = { content: "Hello world", type: "PLAIN_TEXT" as const };

describe("endpoint manifest", () => {
  test("lists every operation of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(7);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "language.documents.analyzeEntities",
      "language.documents.analyzeEntitySentiment",
      "language.documents.analyzeSentiment",
      "language.documents.analyzeSyntax",
      "language.documents.annotateText",
      "language.documents.classifyText",
      "language.documents.moderateText",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.map((entry) => entry.path)).toContain("/v1/documents:moderateText");
  });
});

describe("LanguageClient", () => {
  test("analyzeEntities posts the document to the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ entities: [], language: "en" }));
    const client = new LanguageClient({ fetch });
    const response = await client.analyzeEntities({ document: DOCUMENT });
    expect(response).toEqual({ entities: [], language: "en" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/documents:analyzeEntities`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ document: DOCUMENT });
  });

  test("call() forwards query parameters and skips empty values", async () => {
    const { fetch, calls } = mockFetch(() => json({ sentences: [] }));
    const client = createClient({ fetch });
    await client.call("language.documents.analyzeSentiment", {
      body: { document: DOCUMENT, encodingType: "UTF8" },
      query: { prettyPrint: true, alt: "json", quotaUser: "", callback: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/documents:analyzeSentiment");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.has("quotaUser")).toBe(false);
    expect(url.searchParams.has("callback")).toBe(false);
  });

  test("applies the API key as the key query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ categories: [] }));
    const client = new LanguageClient({ fetch, apiKey: "demo-key" });
    await client.classifyText({ document: DOCUMENT });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("demo-key");
  });

  test("sends the bearer token and every typed method hits its own path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LanguageClient({ fetch, accessToken: "test-token" });
    await client.analyzeEntitySentiment({ document: DOCUMENT });
    await client.analyzeSyntax({ document: DOCUMENT });
    await client.annotateText({ document: DOCUMENT, features: { extractEntities: true } });
    await client.moderateText({ document: DOCUMENT });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/documents:analyzeEntitySentiment",
      "/v1/documents:analyzeSyntax",
      "/v1/documents:annotateText",
      "/v1/documents:moderateText",
    ]);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer test-token")).toBe(true);
  });

  test("rejects unknown operations and unsupported protocols", () => {
    const client = new LanguageClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.endpoint("language.nope.nope")).toThrow("Unknown operation");
    expect(() => new LanguageClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(new LanguageClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/x").toString()).toBe(
      "https://example.test/api/v1/x"
    );
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "rate" }, 429, { "Retry-After": "0" })
        : json({ moderationCategories: [{ name: "safe" }] })
    );
    const client = new LanguageClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.moderateText({ document: DOCUMENT })).resolves.toEqual({
      moderationCategories: [{ name: "safe" }],
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new LanguageClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.moderateText({ document: DOCUMENT }).catch((err: unknown) => err);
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
    await expect(client.moderateText({ document: DOCUMENT })).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new LanguageClient({ fetch: broken.fetch, maxRetries: 0 }).moderateText({ document: DOCUMENT })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new LanguageClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).moderateText({
        document: DOCUMENT,
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new LanguageClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).moderateText({
        document: DOCUMENT,
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("forwards the caller abort signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new LanguageClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.moderateText({ document: DOCUMENT }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => tool.operationId).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ document: DOCUMENT }).success).toBe(true);
      expect(tool.inputSchema.safeParse({ document: { type: "NOT_A_TYPE" } }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ language: "en", entities: [{ name: "Orchid" }] }));
    const tools = createMcpTools(new LanguageClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "language.documents.analyzeEntities");
    if (!tool) {
      throw new Error("analyzeEntities tool missing");
    }
    const result = await tool.handler({ document: DOCUMENT, encodingType: "UTF8" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"language":"en","entities":[{"name":"Orchid"}]}');
    expect(calls[0]?.url).toBe(`${BASE}/v1/documents:analyzeEntities`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ document: DOCUMENT, encodingType: "UTF8" });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new LanguageClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("analyze_entities", { document: { gcsContentUri: "file:///x" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const unexpected = await server.callTool("analyze_entities", { extra: true });
    expect(unexpected.isError).toBe(true);
    const failure = await server.callTool("analyze_entities", { document: DOCUMENT });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("annotateText and classifyText tools forward their richer bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new LanguageClient({ fetch }));
    await server.callTool("annotate_text", {
      document: DOCUMENT,
      features: { extractSyntax: true, extractEntities: true },
    });
    await server.callTool("classify_text", {
      document: DOCUMENT,
      classificationModelOptions: { v2Model: { contentCategoriesVersion: "V2" } },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/documents:annotateText");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      document: DOCUMENT,
      features: { extractSyntax: true, extractEntities: true },
    });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/documents:classifyText");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      document: DOCUMENT,
      classificationModelOptions: { v2Model: { contentCategoriesVersion: "V2" } },
    });
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new LanguageClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-language-v1-openapi");
    expect(server.version).toBe("v1");
    expect(MCP_SERVER.tools).toHaveLength(SDK_ENDPOINTS.length);
  });
});
