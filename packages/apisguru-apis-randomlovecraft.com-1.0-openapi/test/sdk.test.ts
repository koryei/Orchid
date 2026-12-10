import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const book = { id: "afd6", name: "The Shadow Out of Time", year: "1934" };
const sentence = {
  id: "d75b3350",
  sentence: "Around the first week in July I developed an unaccountable set of mixed emotions.",
  book,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /books",
      "GET /books/{id}/sentences",
      "GET /sentences",
      "GET /sentences/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getBooks decodes the data envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [book] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getBooks();
    expect(result.data).toEqual([book]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://randomlovecraft.com/api/books");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSentencesFromBook substitutes the path id and forwards limit", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [sentence] }));
    const client = createClient({ fetch });
    const result = await client.getSentencesFromBook({ id: "afd6", limit: 5 });
    expect(result.data?.[0]?.book?.name).toBe("The Shadow Out of Time");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/books/afd6/sentences");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("getSentences omits an absent limit and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [sentence] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getSentences();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/sentences");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("getSentence escapes the path id and returns a single sentence", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: sentence }));
    const client = new OrchidClient({ fetch });
    const result = await client.getSentence({ id: "a/b c" });
    expect(result.data?.id).toBe("d75b3350");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/sentences/a%2Fb%20c");
  });

  test("rejects limits outside the documented 1-100 range before fetching", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.getSentences({ limit: 0 })).rejects.toThrow("limit must be an integer");
    await expect(client.getSentences({ limit: 101 })).rejects.toThrow("limit must be an integer");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [book] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBooks()).resolves.toEqual({ data: [book] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBooks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSentence({ id: "nope" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBooks()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getBooks({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and cross-origin paths", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/books")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.test/books")).toThrow("URL origin mismatch");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getBooks()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /books",
      "GET /books/{id}/sentences",
      "GET /sentences",
      "GET /sentences/{id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_books handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: [book] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_books");
    if (!tool) {
      throw new Error("list_books tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ data: [book] });
  });

  test("sentences_from_book handler validates input and forwards the id", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [sentence] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sentences_from_book", { id: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("sentences_from_book", { id: "afd6", limit: 3 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/books/afd6/sentences");
    expect(url.searchParams.get("limit")).toBe("3");
  });

  test("get_sentence handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_sentence", { id: "d75b3350" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("random_sentences handler returns the decoded payload", async () => {
    const { fetch } = mockFetch(() => json({ data: [sentence] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("random_sentences", { limit: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").data[0].id).toBe("d75b3350");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ data: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
