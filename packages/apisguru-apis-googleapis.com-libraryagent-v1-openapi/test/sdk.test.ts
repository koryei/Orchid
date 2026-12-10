import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LibraryAgentClient,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/shelves",
      "GET /v1/{name}",
      "POST /v1/{name}:borrow",
      "POST /v1/{name}:return",
      "GET /v1/{parent}/books",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("LibraryAgentClient", () => {
  test("listShelves hits /v1/shelves and forwards paging parameters", async () => {
    const payload = { shelves: [{ name: "shelves/1", theme: "fiction" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new LibraryAgentClient({ fetch });
    const result = await client.listShelves({ pageSize: 10, pageToken: "abc" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://libraryagent.googleapis.com");
    expect(url.pathname).toBe("/v1/shelves");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("abc");
  });

  test("getBook encodes a multi-segment resource name and sends the bearer token", async () => {
    const book = { name: "shelves/1/books/2", title: "Dune", author: "Herbert", read: false };
    const { fetch, calls } = mockFetch(() => json(book));
    const client = createClient({ fetch, accessToken: "secret-token" });
    const result = await client.getBook("shelves/1/books/2", { prettyPrint: true, alt: "json" });
    expect(result).toEqual(book);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/shelves/1/books/2");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("borrowBook and returnBook use POST on the :verb suffix paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "shelves/1/books/2" }));
    const client = new LibraryAgentClient({ fetch });
    await client.borrowBook("shelves/1/books/2");
    await client.returnBook("shelves/1/books/2");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /v1/shelves/1/books/2:borrow",
      "POST /v1/shelves/1/books/2:return",
    ]);
  });

  test("listBooks uses the parent path and the xgafv query alias", async () => {
    const payload = { books: [{ name: "shelves/1/books/2" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new LibraryAgentClient({ fetch, baseUrl: "https://example.test/library/" });
    const result = await client.listBooks("shelves/1", { xgafv: "2", key: "api-key" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/library/v1/shelves/1/books");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json({ shelves: [] })
    );
    const client = new LibraryAgentClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listShelves()).resolves.toEqual({ shelves: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new LibraryAgentClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBook("shelves/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new LibraryAgentClient({ fetch, maxRetries: 3 });
    await expect(client.listBooks("shelves/1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new LibraryAgentClient({ fetch, maxRetries: 0 });
    await expect(client.listShelves()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new LibraryAgentClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listShelves({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new LibraryAgentClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/shelves")).toThrow("Unsupported protocol");
    const safe = new LibraryAgentClient();
    expect(() => safe.getBook("shelves/../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => safe.getBook("shelves/1?evil=1")).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1/shelves",
      "GET /v1/{name}",
      "POST /v1/{name}:borrow",
      "POST /v1/{name}:return",
      "GET /v1/{parent}/books",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("libraryagent_shelves_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ shelves: [{ name: "shelves/1" }] }));
    const tools = createMcpTools(new LibraryAgentClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "libraryagent_shelves_list");
    if (!tool) {
      throw new Error("libraryagent_shelves_list tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"shelves\":[{\"name\":\"shelves/1\"}]}");
  });

  test("book tools validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new LibraryAgentClient({ fetch }));
    const invalid = await server.callTool("libraryagent_shelves_books_borrow", { name: "shelves/1/books/2", pageSize: 1 });
    expect(invalid.isError).toBe(true);
    const traversal = await server.callTool("libraryagent_shelves_books_get", { name: "shelves/.." });
    expect(traversal.isError).toBe(true);
    const failure = await server.callTool("libraryagent_shelves_books_return", { name: "shelves/1/books/2" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list books tool round-trips a successful response", async () => {
    const { fetch, calls } = mockFetch(() => json({ books: [{ title: "Dune" }], nextPageToken: "t" }));
    const server = createMcpServer(new LibraryAgentClient({ fetch }));
    const result = await server.callTool("libraryagent_shelves_books_list", { parent: "shelves/1", pageToken: "t0" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ books: [{ title: "Dune" }], nextPageToken: "t" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/shelves/1/books");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new LibraryAgentClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
