import { describe, expect, test } from "bun:test";
import { ApiError, CoreClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("POST /articles/dedup");
    expect(keys).toContain("GET /articles/get/{coreId}/download/pdf");
    expect(keys).toContain("POST /repositories/search");
    expect(keys).toContain("GET /search/{query}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("CoreClient", () => {
  test("searchAll encodes the path query and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK", data: [], totalHits: 0 }));
    const client = new CoreClient({ fetch, apiKey: "secret-key" });
    const result = await client.searchAll("title:psychology", { page: 2, pageSize: 25 });
    expect(result).toEqual({ status: "OK", data: [], totalHits: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api-v2/search/title%3Apsychology");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("apiKey")).toBe("secret-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("apiKey")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getArticleByCoreIdBatch posts the id array with metadata flags", async () => {
    const { fetch, calls } = mockFetch(() => json([{ status: "OK", data: { id: 1 } }]));
    const client = createClient({ fetch });
    const result = await client.getArticleByCoreIdBatch({ ids: [1, 2], fulltext: true, urls: false });
    expect(Array.isArray(result)).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("[1,2]");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api-v2/articles/get");
    expect(url.searchParams.get("fulltext")).toBe("true");
    expect(url.searchParams.get("urls")).toBe("false");
  });

  test("nearDuplicateArticles forwards every dedup parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK", data: [] }));
    const client = new CoreClient({ fetch });
    await client.nearDuplicateArticles({ title: "Graph theory", year: "2014", repositoryId: "86" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api-v2/articles/dedup");
    expect(url.searchParams.get("title")).toBe("Graph theory");
    expect(url.searchParams.get("year")).toBe("2014");
    expect(url.searchParams.get("repositoryId")).toBe("86");
    expect(calls[0]?.body).toBeNull();
  });

  test("similarArticles sends the text body and limit query", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK", data: [] }));
    const client = new CoreClient({ fetch });
    await client.similarArticles({ text: "quantum computing", limit: 5, citations: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("citations")).toBe("true");
    expect(calls[0]?.body).toBe("{\"text\":\"quantum computing\"}");
  });

  test("getArticlePdfByCoreId returns the raw response for binary content", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(new Uint8Array([37, 80, 68, 70]), { status: 200, headers: { "Content-Type": "application/pdf" } })
    );
    const client = new CoreClient({ fetch });
    const response = await client.getArticlePdfByCoreId("12345");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api-v2/articles/get/12345/download/pdf");
  });

  test("journals and repositories helpers hit their documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK" }));
    const client = new CoreClient({ fetch });
    await client.getJournalByIssn("2296-0597");
    await client.searchJournalsBatch([{ query: "physics" }]);
    await client.getRepositoryById(12, { stats: true });
    await client.searchRepositories("university", { page: 3, depositHistory: true });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api-v2/journals/get/2296-0597",
      "/api-v2/journals/search",
      "/api-v2/repositories/get/12",
      "/api-v2/repositories/search/university",
    ]);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("stats")).toBe("true");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("page")).toBe("3");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("depositHistory")).toBe("true");
    expect(calls[1]?.body).toBe("[{\"query\":\"physics\"}]");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "OK" })
    );
    const client = new CoreClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getJournalByIssn("1234-5678")).resolves.toEqual({ status: "OK" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CoreClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchAll("x").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new CoreClient({ fetch, maxRetries: 3 });
    await expect(client.searchAll("x")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CoreClient({ fetch, maxRetries: 0 });
    await expect(client.getArticleByCoreId(1)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CoreClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.searchAll("x", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    expect(() => new CoreClient({ baseUrl: "ftp://example.test" }).buildUrl("/search")).toThrow(
      "Unsupported protocol"
    );
    const client = new CoreClient({ baseUrl: "https://core.ac.uk/api-v2" });
    expect(client.buildUrl("/search/x").origin).toBe("https://core.ac.uk");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    const dedup = MCP_TOOLS.find((tool) => tool.operationId === "nearDuplicateArticles");
    expect(dedup?.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(dedup?.inputSchema.safeParse({ title: "t" }).success).toBe(true);
  });

  test("search_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: "OK", data: [{ type: "article", id: "7" }], totalHits: 1 }));
    const tools = createMcpTools(new CoreClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_all");
    if (!tool) {
      throw new Error("search_all tool missing");
    }
    const result = await tool.handler({ query: "doi:10.1/x" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: "OK",
      data: [{ type: "article", id: "7" }],
      totalHits: 1,
    });
  });

  test("get_articles_by_ids handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "too many" }, 403));
    const server = createMcpServer(new CoreClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_articles_by_ids", { ids: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_articles_by_ids", { ids: [1] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("get_article_pdf summarises the binary response", async () => {
    const { fetch } = mockFetch(
      () => new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "Content-Type": "application/pdf" } })
    );
    const server = createMcpServer(new CoreClient({ fetch }));
    const result = await server.callTool("get_article_pdf", { coreId: "99" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: 200,
      contentType: "application/pdf",
      bytes: 3,
    });
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", () => {
    const server = createMcpServer(new CoreClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(18);
    return server.callTool("does_not_exist", {}).then((result) => {
      expect(result.isError).toBe(true);
    });
  });
});
