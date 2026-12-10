import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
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
      body: init?.body,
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
      "GET /dictionaries",
      "POST /dictionaries",
      "GET /documents",
      "POST /documents",
      "GET /documents/{docId}",
      "GET /searches",
      "POST /searches",
      "GET /searches/{docId}/{dictionaryId}",
      "GET /webscans",
      "POST /webscans",
      "GET /webscans/{scanId}",
      "GET /webscans/{scanId}/webUrls/{urlId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sends the apiKey header and reads the document list", async () => {
    const payload = [{ id: 1, name: "My Document.pdf" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const documents = await client.listDocuments();
    expect(documents).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.visiblethread.com/api/v1/documents");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("apiKey")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDocumentById encodes the path parameter", async () => {
    const payload = { id: 7, title: "Doc", paragraphs: [], stats: { wordCount: 3 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getDocumentById(7);
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/documents/7");
  });

  test("getSearchResults forwards docId, dictionaryId and matchingOnly", async () => {
    const payload = { matches: [{ paragraphIndex: 1, text: "hello" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getSearchResults(12, 34, true);
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/searches/12/34");
    expect(url.searchParams.get("matchingOnly")).toBe("true");
  });

  test("runScan posts JSON and honours a custom baseUrl", async () => {
    const payload = {
      id: 56487,
      title: "My scan",
      webUrls: [{ id: 88596, url: "http://example.test" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const created = await client.runScan({
      title: "My scan",
      webUrls: [{ url: "http://example.test" }],
      scanSettings: { longSentenceWordCount: 20, veryLongSentenceWordCount: 30 },
    });
    expect(created.id).toBe(56487);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/webscans");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      title: "My scan",
      webUrls: [{ url: "http://example.test" }],
      scanSettings: { longSentenceWordCount: 20, veryLongSentenceWordCount: 30 },
    });
  });

  test("getScanUrlById renders both path ids", async () => {
    const payload = { title: "Page", url: "http://example.test", stats: { wordCount: 10 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const detail = await client.getScanUrlById(11, 22);
    expect(detail.url).toBe("http://example.test");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/webscans/11/webUrls/22");
  });

  test("uploadDocument sends multipart form data with scan settings", async () => {
    const payload = {
      docId: 99,
      task: "parse",
      scanSettings: { longSentenceWordCount: 25, veryLongSentenceWordCount: 30 },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const created = await client.uploadDocument(
      new Blob(["hello world"], { type: "text/plain" }),
      { longSentenceWordCount: 18 },
      { fileName: "report.txt" }
    );
    expect(created.docId).toBe(99);
    const form = calls[0]?.body;
    expect(form instanceof FormData).toBe(true);
    if (form instanceof FormData) {
      expect(form.get("longSentenceWordCount")).toBe("18");
      expect(form.get("file")).toBeInstanceOf(Blob);
    }
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDictionaries()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "analysis pending" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getScanById(5).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "analysis pending" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "document not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDocumentById(123)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listWebScans()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSearches({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listDocuments()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_documents handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: 3, name: "Doc.pdf" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_documents");
    if (!tool) {
      throw new Error("list_documents tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"id":3,"name":"Doc.pdf"}]');
  });

  test("get_web_scan_url handler validates input and forwards ids", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ title: "Page", url: "http://x.test", stats: {} })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_web_scan_url", { scanId: "nope" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_web_scan_url", { scanId: 8, urlId: 9 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/webscans/8/webUrls/9");
  });

  test("upload_dictionary handler posts the CSV content", async () => {
    const { fetch, calls } = mockFetch(() => json({ dictId: 5 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("upload_dictionary", {
      file: "term,context\nalpha,beta",
      fileName: "dict.csv",
    });
    expect(result.isError).toBeUndefined();
    const form = calls[0]?.body;
    expect(form instanceof FormData).toBe(true);
    if (form instanceof FormData) {
      const entry = form.get("file");
      expect(entry instanceof Blob).toBe(true);
      if (entry instanceof Blob) {
        expect(await entry.text()).toBe("term,context\nalpha,beta");
      }
    }
  });

  test("run_web_scan handler rejects invalid URLs and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("run_web_scan", {
      title: "t",
      webUrls: [{ url: "not-a-url" }],
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("run_web_scan", {
      title: "t",
      webUrls: [{ url: "https://example.test" }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
