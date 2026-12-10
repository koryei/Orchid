import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LanguageClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";
import type { Document } from "../src/types";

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

const PLAIN_DOC: Document = { type: "PLAIN_TEXT", content: "Orchid ships zero-dependency SDKs." };

describe("endpoint manifest", () => {
  test("resolves every operation from the compact trie", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("language.documents.analyzeEntities")).toEqual({
      method: "POST",
      path: "/v1beta1/documents:analyzeEntities",
      operationId: "language.documents.analyzeEntities",
    });
    expect(byId.get("language.documents.analyzeSentiment")?.path).toBe(
      "/v1beta1/documents:analyzeSentiment"
    );
    expect(byId.get("language.documents.analyzeSyntax")?.method).toBe("POST");
    expect(byId.get("language.documents.annotateText")?.path).toBe("/v1beta1/documents:annotateText");
  });
});

describe("LanguageClient", () => {
  test("analyzeSentiment posts the typed body to the default base URL", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ language: "en", documentSentiment: { score: 0.8, magnitude: 0.8 } })
    );
    const client = new LanguageClient({ fetch });
    const result = await client.analyzeSentiment({ document: PLAIN_DOC });
    expect(result.language).toBe("en");
    expect(result.documentSentiment?.score).toBe(0.8);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1beta1/documents:analyzeSentiment`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ document: PLAIN_DOC });
  });

  test("analyzeEntities and analyzeSyntax hit their own endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("analyzeEntities")
        ? json({ entities: [{ name: "Orchid", type: "ORGANIZATION", salience: 0.7 }] })
        : json({ tokens: [{ lemma: "ship", partOfSpeech: { tag: "VERB" } }] })
    );
    const client = createClient({ fetch });
    const entities = await client.analyzeEntities({ document: PLAIN_DOC, encodingType: "UTF8" });
    const syntax = await client.analyzeSyntax({ document: PLAIN_DOC });
    expect(entities.entities?.[0]?.name).toBe("Orchid");
    expect(syntax.tokens?.[0]?.lemma).toBe("ship");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1beta1/documents:analyzeEntities",
      "/v1beta1/documents:analyzeSyntax",
    ]);
  });

  test("annotateText forwards features and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ language: "en", entities: [], tokens: [] }));
    const client = new LanguageClient({ fetch, accessToken: "test-token" });
    const result = await client.annotateText(
      { document: PLAIN_DOC, features: { extractEntities: true, extractSyntax: true } },
      { query: { alt: "json", prettyPrint: true, quotaUser: "worker-1", callback: undefined } }
    );
    expect(result.language).toBe("en");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/documents:annotateText");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("worker-1");
    expect(url.searchParams.has("callback")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("call() dispatches by operation id and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new LanguageClient({ fetch, baseUrl: "https://proxy.example.test/language" });
    await client.call("language.documents.analyzeEntities", {
      body: { document: PLAIN_DOC },
    });
    expect(calls[0]?.url).toBe(
      "https://proxy.example.test/language/v1beta1/documents:analyzeEntities"
    );
    expect(() =>
      client.call("language.documents.missing" as Parameters<LanguageClient["call"]>[0])
    ).toThrow("Unknown operation");
  });

  test("rejects unsupported protocols, traversal paths and missing parameters", () => {
    expect(() => new LanguageClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new LanguageClient().buildUrl("/v1beta1/{documents}", { documents: "../secret" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      new LanguageClient().buildUrl("/v1beta1/{documents}", { documents: "a/b" })
    ).toThrow("Unsafe path parameter");
    expect(() => new LanguageClient().buildUrl("/v1beta1/{documents}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" })
        : json({ language: "en" })
    );
    const client = new LanguageClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.analyzeSentiment({ document: PLAIN_DOC })).resolves.toEqual({ language: "en" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new LanguageClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.analyzeSyntax({ document: PLAIN_DOC }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses and rejects malformed JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400 } }, 400));
    const client = new LanguageClient({ fetch, maxRetries: 3 });
    await expect(client.analyzeEntities({ document: PLAIN_DOC })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new LanguageClient({ fetch: broken.fetch, maxRetries: 0 }).analyzeEntities({ document: PLAIN_DOC })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new LanguageClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 })
        .analyzeSentiment({ document: PLAIN_DOC })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new LanguageClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).analyzeSentiment({
        document: PLAIN_DOC,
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
      client.annotateText({ document: PLAIN_DOC }, { signal: controller.signal })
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
      expect(tool.inputSchema.safeParse({ body: { document: PLAIN_DOC } }).success).toBe(true);
    }
    expect(MCP_TOOLS.map((tool) => tool.name)).toEqual([
      "documents_analyze_entities",
      "documents_analyze_sentiment",
      "documents_analyze_syntax",
      "documents_annotate_text",
    ]);
    expect(toolNameFor("language.documents.analyzeEntities")).toBe("documents_analyze_entities");
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ language: "en", entities: [] }));
    const tools = createMcpTools(new LanguageClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "language.documents.analyzeEntities");
    if (!tool) {
      throw new Error("analyzeEntities tool missing");
    }
    const result = await tool.handler({ body: { document: PLAIN_DOC } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"language\":\"en\",\"entities\":[]}");
    expect(calls[0]?.url).toBe(`${BASE}/v1beta1/documents:analyzeEntities`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const server = createMcpServer(new LanguageClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("language.documents.analyzeSentiment");
    const invalid = await server.callTool(name, { extra: true });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool(name, { body: { document: PLAIN_DOC } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new LanguageClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-language-v1beta1-openapi");
    expect(server.version).toBe("v1beta1");
  });
});
