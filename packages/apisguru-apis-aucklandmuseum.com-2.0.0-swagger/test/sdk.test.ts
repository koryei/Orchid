import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(6);
    expect(keys).toContain("GET /id/media/{path}");
    expect(keys).toContain("POST /search/{index}/{operation}");
    expect(keys).toContain("POST /sparql");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes placeholders keeping slash separators", () => {
    expect(fillPath("/id/{identifier}", { identifier: "subject/1234" })).toBe("/id/subject/1234");
    expect(fillPath("/search/{index}/{operation}", { index: "cenotaph", operation: "_search" })).toBe(
      "/search/cenotaph/_search"
    );
    expect(fillPath("/id/media/{path}", { path: "a b/c" })).toBe("/id/media/a%20b/c");
    expect(() => fillPath("/id/{identifier}", {})).toThrow("Missing path parameter: identifier");
  });
});

describe("OrchidClient", () => {
  test("getSubject builds the identifier URL and honours the Accept header", async () => {
    const payload = { "@id": "subject/1", label: "Kauri" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getSubject({ identifier: "subject/1", accept: "application/ld+json" })
    ).resolves.toEqual(payload);
    expect(calls[0]?.url).toBe("https://api.aucklandmuseum.com/id/subject/1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/ld+json");
  });

  test("search forwards index, operation and q query parameter", async () => {
    const result = { took: 3, hits: { total: 1, hits: [{ _id: "abc" }] } };
    const { fetch, calls } = mockFetch(() => json(result));
    const client = createClient({ fetch });
    await expect(
      client.search("collectionsonline", "_search", { q: "canoe", params: { size: 10 } })
    ).resolves.toEqual(result);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/collectionsonline/_search");
    expect(url.searchParams.get("q")).toBe("canoe");
    expect(url.searchParams.get("size")).toBe("10");
  });

  test("searchPost sends a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ took: 1, hits: { total: 0 } }));
    const client = new OrchidClient({ fetch });
    await client.searchPost("cenotaph", "_search", { body: { query: { match_all: {} } } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ query: { match_all: {} } }));
  });

  test("sparql forwards query, callback and infer parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ head: { vars: ["s"] } }));
    const client = new OrchidClient({ fetch });
    await client.sparql({ query: "SELECT * WHERE { ?s ?p ?o }", callback: "cb", infer: false });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/sparql");
    expect(url.searchParams.get("query")).toBe("SELECT * WHERE { ?s ?p ?o }");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("infer")).toBe("false");
  });

  test("sparqlPost sends a form encoded body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.sparqlPost({ query: "ASK { ?s ?p ?o }", infer: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("query=ASK+%7B+%3Fs+%3Fp+%3Fo+%7D&infer=true");
  });

  test("getMedia returns raw bytes for a successful response", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71]);
    const { fetch, calls } = mockFetch(
      () => new Response(bytes, { status: 200, headers: { "Content-Type": "image/png" } })
    );
    const client = new OrchidClient({ fetch });
    const buffer = await client.getMedia({ path: "subject/1/media/2", rendering: "thumbnail.jpg" });
    expect(buffer.byteLength).toBe(4);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/id/media/subject/1/media/2");
    expect(url.searchParams.get("rendering")).toBe("thumbnail.jpg");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ hits: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.search("cenotaph", "_search")).resolves.toEqual({ hits: {} });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.getSubject({ identifier: "subject/9" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and unsafe base URLs", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.search("cenotaph", "_search")).rejects.toThrow("Malformed JSON response");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/sparql")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.search("cenotaph", "_search", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.search("cenotaph", "_search")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(6);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique and every endpoint is represented", () => {
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(6);
    expect(MCP_TOOLS.map((t) => t.operationId)).toContain("post sparql");
  });

  test("get_search handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ took: 2, hits: { total: 1 } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_search");
    if (!tool) {
      throw new Error("get_search tool missing");
    }
    const result = await tool.handler({ index: "cenotaph", operation: "_search", q: "war" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"took":2,"hits":{"total":1}}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/cenotaph/_search");
    expect(url.searchParams.get("q")).toBe("war");
  });

  test("post_sparql validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("post_sparql", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("post_sparql", { query: "ASK { ?s ?p ?o }" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toBe("apisguru-apis-aucklandmuseum.com-2.0.0-swagger");
  });
});
