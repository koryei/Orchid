import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DocumentAiClient,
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
      "GET /v1beta2/{name}",
      "POST /v1beta2/{parent}/documents:batchProcess",
      "POST /v1beta2/{parent}/documents:process",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("documentai."))).toBe(true);
  });
});

describe("DocumentAiClient", () => {
  test("getOperation hits the templated operation path", async () => {
    const operation = { name: "projects/p/locations/l/operations/o", done: true };
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new DocumentAiClient({ fetch });
    const result = await client.getOperation("projects/p/locations/l/operations/o");
    expect(result).toEqual(operation);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://documentai.googleapis.com/v1beta2/projects/p/locations/l/operations/o"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("processDocument POSTs the body with parent in the path", async () => {
    const document = { text: "hello world", mimeType: "application/pdf" };
    const { fetch, calls } = mockFetch(() => json(document));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.processDocument("projects/p/locations/us", {
      documentType: "invoice",
      inputConfig: { mimeType: "application/pdf", contents: "aGVsbG8=" },
    });
    expect(result).toEqual(document);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1beta2/projects/p/locations/us/documents:process");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent.documentType).toBe("invoice");
    expect((sent.inputConfig as Record<string, unknown>).mimeType).toBe("application/pdf");
  });

  test("batchProcessDocuments forwards query params and the OAuth bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/1", done: false }));
    const client = new DocumentAiClient({ fetch, accessToken: "token-123" });
    const result = await client.batchProcessDocuments(
      "projects/p/locations/eu",
      { requests: [{ inputConfig: { gcsSource: { uri: "gs://bucket/doc.pdf" } } }] },
      { query: { prettyPrint: true, alt: "json" } }
    );
    expect(result.done).toBe(false);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta2/projects/p/locations/eu/documents:batchProcess");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("percent-encodes path parameters while keeping separators", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DocumentAiClient({ fetch });
    await client.getOperation("projects/a b/locations/x?y/operations/o#1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta2/projects/a%20b/locations/x%3Fy/operations/o%231");
    expect(url.search).toBe("");
  });

  test("rejects missing path parameters before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DocumentAiClient({ fetch });
    await expect(client.processDocument("", {})).rejects.toThrow(
      "Missing required path parameter: parent"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ done: true })
    );
    const client = new DocumentAiClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("operations/1")).resolves.toEqual({ done: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new DocumentAiClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.processDocument("projects/p").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 403));
    const client = new DocumentAiClient({ fetch, maxRetries: 3 });
    await expect(client.getOperation("operations/1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DocumentAiClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("operations/1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DocumentAiClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("operations/1", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new DocumentAiClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta2/{name}", { name: "operations/1" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new DocumentAiClient({
      fetch,
      headers: { "X-Evil": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getOperation("operations/1")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1beta2/{name}",
      "POST /v1beta2/{parent}/documents:batchProcess",
      "POST /v1beta2/{parent}/documents:process",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(20);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_operation handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "operations/7", done: true }));
    const tools = createMcpTools(new DocumentAiClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_operation");
    if (!tool) {
      throw new Error("get_operation tool missing");
    }
    const result = await tool.handler({ name: "operations/7" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"operations/7","done":true}');
  });

  test("process_document handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new DocumentAiClient({ fetch }));
    const invalid = await server.callTool("process_document", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("process_document", {
      parent: "projects/p/locations/l",
      documentType: "general",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("batch_process_documents handler forwards requests and query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/9" }));
    const server = createMcpServer(new DocumentAiClient({ fetch }));
    const result = await server.callTool("batch_process_documents", {
      parent: "projects/p/locations/l",
      requests: [{ inputConfig: { gcsSource: { uri: "gs://b/d.pdf" } } }],
      query: { prettyPrint: false },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta2/projects/p/locations/l/documents:batchProcess");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as {
      requests?: { inputConfig?: { gcsSource?: { uri?: string } } }[];
    };
    expect(sent.requests?.[0]?.inputConfig?.gcsSource?.uri).toBe("gs://b/d.pdf");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new DocumentAiClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
