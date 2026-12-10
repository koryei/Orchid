import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ListenNotesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MCP_SERVER } from "../src/index";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /best_podcasts");
    expect(keys).toContain("GET /curated_podcasts/{id}");
    expect(keys).toContain("POST /episodes");
    expect(keys).toContain("DELETE /podcasts/{id}");
    expect(keys).toContain("GET /podcasts/{id}");
    expect(keys).toContain("GET /podcasts/domains/{domain_name}");
    expect(keys).toContain("POST /podcasts/submit");
    expect(keys).toContain("GET /search");
    expect(keys).toContain("GET /typeahead");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ListenNotesClient", () => {
  test("sends the API key header and decodes a genres payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ genres: [{ id: 93, name: "Business", parent_id: 67 }] }));
    const client = new ListenNotesClient({ fetch, apiKey: "secret-key" });
    const response = await client.getGenres({ top_level_only: 1 });
    expect(response.genres[0]?.name).toBe("Business");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-ListenAPI-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://listen-api.listennotes.com");
    expect(url.pathname).toBe("/api/v2/genres");
    expect(url.searchParams.get("top_level_only")).toBe("1");
  });

  test("forwards every search filter as query parameters", async () => {
    const payload = { count: 2, total: 1989, next_offset: 2, took: 0.093, results: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.search({
      q: "star wars",
      type: "podcast",
      sort_by_date: 1,
      offset: 2,
      len_min: 10,
      genre_ids: "68,82",
      published_after: 0,
      safe_mode: 1,
      unique_podcasts: 1,
      page_size: 5,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/search");
    expect(url.searchParams.get("q")).toBe("star wars");
    expect(url.searchParams.get("type")).toBe("podcast");
    expect(url.searchParams.get("sort_by_date")).toBe("1");
    expect(url.searchParams.get("offset")).toBe("2");
    expect(url.searchParams.get("len_min")).toBe("10");
    expect(url.searchParams.get("genre_ids")).toBe("68,82");
    expect(url.searchParams.get("published_after")).toBe("0");
    expect(url.searchParams.get("safe_mode")).toBe("1");
    expect(url.searchParams.get("unique_podcasts")).toBe("1");
    expect(url.searchParams.get("page_size")).toBe("5");
  });

  test("encodes path parameters and omits empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "x", podcasts: [] }));
    const client = new ListenNotesClient({ fetch });
    await client.getPodcastsByDomainName("nytimes.com", {});
    await client.getCuratedPodcastById("a/b c");
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/api/v2/podcasts/domains/nytimes.com");
    expect([...first.searchParams.keys()]).toEqual([]);
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/api/v2/curated_podcasts/a%2Fb%20c");
  });

  test("posts form-encoded bodies for batch episode lookups", async () => {
    const { fetch, calls } = mockFetch(() => json({ episodes: [] }));
    const client = new ListenNotesClient({ fetch });
    await client.getEpisodesInBatch({ ids: "abc,def" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("ids=abc%2Cdef");
  });

  test("deletes a podcast with a reason query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "in review" }));
    const client = new ListenNotesClient({ fetch });
    const result = await client.deletePodcastById("pod-1", { reason: "copyright violation" });
    expect(result.status).toBe("in review");
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/podcasts/pod-1");
    expect(url.searchParams.get("reason")).toBe("copyright violation");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ status: "error" }, 429, { "Retry-After": "0" }) : json({ languages: ["English"] })
    );
    const client = new ListenNotesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLanguages()).resolves.toEqual({ languages: ["English"] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "server error" }, 503));
    const client = new ListenNotesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRegions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: "server error" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "bad request" }, 400));
    const client = new ListenNotesClient({ fetch, maxRetries: 3 });
    await expect(client.spellcheck({ q: "(" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ListenNotesClient({ fetch, maxRetries: 0 });
    await expect(client.getTrendingSearches()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ListenNotesClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.justListen({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and cross-origin paths", () => {
    const client = new ListenNotesClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/genres")).toThrow("Unsupported protocol");
    const plain = new ListenNotesClient({ baseUrl: "https://example.test/api" });
    expect(plain.buildUrl("/genres").toString()).toBe("https://example.test/api/genres");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ genres: [] }));
    const client = new ListenNotesClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getGenres()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(24);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("GET /best_podcasts");
    expect(keys).toContain("POST /podcasts/submit");
    expect(keys).toContain("DELETE /podcasts/{id}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search tool validates input and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, results: [], total: 0 }));
    const server = createMcpServer(new ListenNotesClient({ fetch }));
    const invalid = await server.callTool("search", { type: "episode" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);
    const ok = await server.callTool("search", { q: "jazz", type: "curated", page_size: 3 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("jazz");
    expect(url.searchParams.get("type")).toBe("curated");
    expect(url.searchParams.get("page_size")).toBe("3");
  });

  test("get_podcast_by_id tool executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "abc", title: "Show", episodes: [] }));
    const tools = createMcpTools(new ListenNotesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_podcast_by_id");
    if (!tool) {
      throw new Error("get_podcast_by_id tool missing");
    }
    const result = await tool.handler({ id: "abc", sort: "oldest_first" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "abc", title: "Show", episodes: [] }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/podcasts/abc");
    expect(url.searchParams.get("sort")).toBe("oldest_first");
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ status: "unauthorized" }, 401));
    const server = createMcpServer(new ListenNotesClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_genres", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = MCP_SERVER;
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
    expect(server.name).toBe("apisguru-apis-listennotes.com-2.0-openapi");
    expect(server.version).toBe("2.0.0");
  });
});
