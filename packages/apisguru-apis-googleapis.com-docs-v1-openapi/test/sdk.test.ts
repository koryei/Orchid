import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GoogleDocsClient,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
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

const sampleDocument = {
  documentId: "1abcDEF",
  title: "Project Plan",
  revisionId: "rev-1",
  body: { content: [{ startIndex: 0, endIndex: 12, paragraph: { elements: [] } }] },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v1/documents",
      "GET /v1/documents/{documentId}",
      "POST /v1/documents/{documentId}:batchUpdate",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "docs.documents.create",
      "docs.documents.get",
      "docs.documents.batchUpdate",
    ]);
  });
});

describe("GoogleDocsClient", () => {
  test("createDocument posts the document body to /v1/documents", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDocument));
    const client = new GoogleDocsClient({ fetch });
    const created = await client.createDocument({ title: "Project Plan" });
    expect(created.documentId).toBe("1abcDEF");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://docs.googleapis.com/v1/documents");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "Project Plan" });
  });

  test("getDocument encodes the document ID and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDocument));
    const client = new GoogleDocsClient({ fetch });
    const doc = await client.getDocument("1abcDEF", {
      suggestionsViewMode: "PREVIEW_SUGGESTIONS_ACCEPTED",
      prettyPrint: true,
      fields: "body,title",
    });
    expect(doc.title).toBe("Project Plan");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/documents/1abcDEF");
    expect(url.searchParams.get("suggestionsViewMode")).toBe("PREVIEW_SUGGESTIONS_ACCEPTED");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("fields")).toBe("body,title");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("batchUpdateDocument posts requests to the colon-suffixed path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ documentId: "1abcDEF", replies: [{ insertText: {} }] })
    );
    const client = new GoogleDocsClient({ fetch });
    const response = await client.batchUpdateDocument(
      "1abcDEF",
      {
        requests: [{ insertText: { text: "Hello", location: { index: 1 } } }],
        writeControl: { requiredRevisionId: "rev-1" },
      },
      { alt: "json" }
    );
    expect(response.documentId).toBe("1abcDEF");
    expect(response.replies).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/documents/1abcDEF:batchUpdate");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      requests: [{ insertText: { text: "Hello", location: { index: 1 } } }],
      writeControl: { requiredRevisionId: "rev-1" },
    });
  });

  test("injects bearer auth, API key header and the $.xgafv query name", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDocument));
    const client = createClient({ fetch, accessToken: "tok-123", apiKey: "key-456" });
    await client.getDocument("1abcDEF", { xgafv: "2" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("key")).toBe("key-456");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
    expect(calls[0]?.headers.get("X-Goog-Api-Key")).toBe("key-456");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new GoogleDocsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getDocument("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getDocument("a/b")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getDocument("%2e%2e")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v1/documents/{documentId}")).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildUrl("/v1/documents/{documentId}", { documentId: "" })).toThrow(
      "Empty path parameter"
    );
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() =>
      new GoogleDocsClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/documents")
    ).toThrow("Unsupported protocol");
    const client = new GoogleDocsClient({ baseUrl: "https://example.test/docs/" });
    expect(client.buildUrl("/v1/documents").toString()).toBe(
      "https://example.test/docs/v1/documents"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json(sampleDocument)
    );
    const client = new GoogleDocsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDocument("1abcDEF")).resolves.toMatchObject({ title: "Project Plan" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new GoogleDocsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDocument("1abcDEF").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new GoogleDocsClient({ fetch, maxRetries: 3 });
    await expect(client.getDocument("1abcDEF")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new GoogleDocsClient({ fetch, maxRetries: 0 });
    await expect(client.getDocument("1abcDEF")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new GoogleDocsClient({
      fetch: mockFetch(() => json(sampleDocument)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getDocument("1abcDEF")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new GoogleDocsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDocument("1abcDEF", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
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

  test("get_document handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDocument));
    const tools = createMcpTools(new GoogleDocsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_document");
    if (!tool) {
      throw new Error("get_document tool missing");
    }
    const result = await tool.handler({ documentId: "1abcDEF", suggestionsViewMode: "SUGGESTIONS_INLINE" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({ title: "Project Plan" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("suggestionsViewMode")).toBe("SUGGESTIONS_INLINE");
  });

  test("create_document handler posts the supplied document", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDocument));
    const server = createMcpServer(new GoogleDocsClient({ fetch }));
    const result = await server.callTool("create_document", { document: { title: "Notes" } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "Notes" });
  });

  test("batch_update_document validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new GoogleDocsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("batch_update_document", {
      documentId: "1abcDEF",
      request: { requests: "nope" },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("batch_update_document", {
      documentId: "../secret",
      request: { requests: [] },
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("batch_update_document", {
      documentId: "1abcDEF",
      request: { requests: [{ insertText: { text: "Hi" } }] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new GoogleDocsClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-docs-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
