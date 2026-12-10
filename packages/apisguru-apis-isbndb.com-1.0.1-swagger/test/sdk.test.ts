import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IsbndbClient,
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

const sampleBook = {
  isbn: "0306406152",
  isbn13: "9780306406157",
  title: "The Fellowship of the Ring",
  title_long: "The Fellowship of the Ring (The Lord of the Rings, #1)",
  authors: ["J. R. R. Tolkien"],
  publisher: "Houghton Mifflin",
  date_published: "1954-07-29T00:00:00.000Z",
  pages: 423,
  language: "en",
  subjects: ["Fantasy fiction"],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /author/{name}",
      "GET /authors/{query}",
      "GET /book/{isbn}",
      "GET /books/{query}",
      "GET /publisher/{name}",
      "GET /publishers/{query}",
      "GET /search",
      "GET /stats",
      "GET /subject/{name}",
      "GET /subjects/{query}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(
      true
    );
  });
});

describe("IsbndbClient", () => {
  test("getBook hits /book/{isbn} and sends the api key header", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleBook));
    const client = new IsbndbClient({ fetch, apiKey: "test-key" });
    const book = await client.getBook("9780306406157");
    expect(book.title).toBe("The Fellowship of the Ring");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.isbndb.com/book/9780306406157");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-api-key")).toBe("test-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAuthor and searchAuthors encode pagination query parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/authors") ? json({ authors: ["Tolkien"], total: 1 }) : json({ author: "Tolkien", books: [sampleBook] })
    );
    const client = createClient({ fetch });
    const author = await client.getAuthor("J. R. R. Tolkien", { page: 2, pageSize: 50 });
    expect(author.books?.[0]?.isbn13).toBe("9780306406157");
    const results = await client.searchAuthors("Tolkien", { page: 1 });
    expect(results.total).toBe(1);
    const urls = calls.map((call) => new URL(call.url));
    expect(urls[0]?.pathname).toBe("/author/J.%20R.%20R.%20Tolkien");
    expect(urls[0]?.searchParams.get("page")).toBe("2");
    expect(urls[0]?.searchParams.get("pageSize")).toBe("50");
    expect(urls[1]?.searchParams.get("page")).toBe("1");
    expect(urls[1]?.searchParams.get("pageSize")).toBeNull();
  });

  test("searchBooks forwards the author filter and resolves a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ books: [sampleBook], total: 1 }));
    const client = new IsbndbClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.searchBooks("hobbit", { author: "Tolkien", pageSize: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/books/hobbit");
    expect(url.searchParams.get("author")).toBe("Tolkien");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("getPublisher, searchPublishers, getSubject, searchSubjects, searchAll and getStats reach their paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname === "/stats") return json({ books: 1, authors: 2 });
      if (url.pathname === "/search") return json({ books: [sampleBook] });
      if (url.pathname.startsWith("/publisher/")) return json({ name: "Houghton Mifflin", books: [{ isbn: "0306406152" }] });
      if (url.pathname.startsWith("/publishers/")) return json({ publishers: ["Houghton Mifflin"] });
      if (url.pathname.startsWith("/subject/")) return json({ subject: "Fantasy fiction", parent: "Fiction" });
      return json({ subjects: ["Fantasy fiction"] });
    });
    const client = new IsbndbClient({ fetch });
    const publisher = await client.getPublisher("Houghton Mifflin");
    expect(publisher.name).toBe("Houghton Mifflin");
    await client.searchPublishers("Houghton", { page: 3 });
    const subject = await client.getSubject("Fantasy fiction");
    expect(subject.parent).toBe("Fiction");
    await client.searchSubjects("Fantasy", { pageSize: 5 });
    await client.searchAll({ q: "title:hobbit" });
    const stats = await client.getStats();
    expect(stats).toEqual({ books: 1, authors: 2 });
    const urls = calls.map((call) => new URL(call.url));
    expect(urls.map((url) => url.pathname)).toEqual([
      "/publisher/Houghton%20Mifflin",
      "/publishers/Houghton",
      "/subject/Fantasy%20fiction",
      "/subjects/Fantasy",
      "/search",
      "/stats",
    ]);
    expect(urls[1]?.searchParams.get("page")).toBe("3");
    expect(urls[3]?.searchParams.get("pageSize")).toBe("5");
    expect(urls[4]?.searchParams.get("q")).toBe("title:hobbit");
  });

  test("rejects path traversal, empty and missing path parameters", async () => {
    const client = new IsbndbClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getBook("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getSubject("a/b")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getBook("")).rejects.toThrow("Empty path parameter");
    expect(() => client.buildUrl("/book/{isbn}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new IsbndbClient({ baseUrl: "ftp://example.test" }).buildUrl("/stats")).toThrow(
      "Unsupported protocol"
    );
    const client = new IsbndbClient({ baseUrl: "https://example.test/v1" });
    expect(client.buildUrl("/stats").toString()).toBe("https://example.test/v1/stats");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ books: 1 })
    );
    const client = new IsbndbClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStats()).resolves.toEqual({ books: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new IsbndbClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStats().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new IsbndbClient({ fetch, maxRetries: 3 });
    await expect(client.getBook("0000000000")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IsbndbClient({ fetch, maxRetries: 0 });
    await expect(client.getStats()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new IsbndbClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.getStats({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new IsbndbClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getStats()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("get_book handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleBook));
    const tools = createMcpTools(new IsbndbClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "get_book");
    if (!tool) {
      throw new Error("get_book tool missing");
    }
    const result = await tool.handler({ isbn: "9780306406157" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").isbn13).toBe("9780306406157");
    expect(calls[0]?.url).toBe("https://api.isbndb.com/book/9780306406157");
  });

  test("search_books validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new IsbndbClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("search_books", { query: "hobbit", author: 5 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("search_books", { query: "../secret" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("search_books", { query: "hobbit" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new IsbndbClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-isbndb.com-1.0.1-swagger");
    expect(server.version).toBe("1.0.1");
  });
});
