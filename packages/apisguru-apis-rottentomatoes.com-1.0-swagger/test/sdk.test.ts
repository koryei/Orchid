import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RottenTomatoesClient,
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("GET /movies/{id}/reviews.json");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RottenTomatoesClient", () => {
  test("getLists hits /lists.json and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ lists: { movies: "http://x" } }));
    const client = new RottenTomatoesClient({ fetch });
    const result = await client.getLists();
    expect(result).toEqual({ lists: { movies: "http://x" } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://api.rottentomatoes.com/api/public/v1.0/lists.json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCurrentReleaseDvds forwards paging and country plus the API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ dvds: [] }));
    const client = createClient({ fetch, apiKey: "secret-key" });
    await client.getCurrentReleaseDvds({ page_limit: "5", page: "2", country: "uk" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/public/v1.0/lists/dvds/current_releases.json");
    expect(url.searchParams.get("page_limit")).toBe("5");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("country")).toBe("uk");
    expect(url.searchParams.get("apikey")).toBe("secret-key");
  });

  test("getMovie interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 770672122, title: "Toy Story 3" }));
    const client = new RottenTomatoesClient({ fetch, baseUrl: "https://example.test/api/" });
    const movie = await client.getMovie("770672122");
    expect(movie).toEqual({ id: 770672122, title: "Toy Story 3" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/movies/770672122.json");
  });

  test("getMovieReviews forwards review_type, page_limit, page and country", async () => {
    const { fetch, calls } = mockFetch(() => json({ reviews: [] }));
    const client = new RottenTomatoesClient({ fetch });
    await client.getMovieReviews("42", { review_type: "all", page_limit: "10", page: "3", country: "ca" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/public/v1.0/movies/42/reviews.json");
    expect(url.searchParams.get("review_type")).toBe("all");
    expect(url.searchParams.get("page_limit")).toBe("10");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.get("country")).toBe("ca");
  });

  test("searchMovies URI-encodes the query text", async () => {
    const { fetch, calls } = mockFetch(() => json({ movies: [] }));
    const client = new RottenTomatoesClient({ fetch });
    await client.searchMovies({ q: "toy story", page_limit: "10" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("toy story");
    expect(url.toString()).toContain("q=toy+story");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ movies: [] })
    );
    const client = new RottenTomatoesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMovieLists()).resolves.toEqual({ movies: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new RottenTomatoesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDvdLists().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 403));
    const client = new RottenTomatoesClient({ fetch, maxRetries: 3 });
    await expect(client.getUpcomingDvds()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RottenTomatoesClient({ fetch, maxRetries: 0 });
    await expect(client.getMovieAlias()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RottenTomatoesClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMovieCast("1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new RottenTomatoesClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/lists.json")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new RottenTomatoesClient({ fetch, headers: { "X-Trace": "a\r\nSet-Cookie: evil=1" } });
    await expect(client.getLists()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_movie tool executes the SDK call with the given id", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, title: "Up" }));
    const tools = createMcpTools(new RottenTomatoesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_movie");
    if (!tool) {
      throw new Error("get_movie tool missing");
    }
    const result = await tool.handler({ id: "7" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":7,"title":"Up"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/public/v1.0/movies/7.json");
  });

  test("get_movie rejects an empty id before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new RottenTomatoesClient({ fetch }));
    const result = await server.callTool("get_movie", { id: "" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("get_movie_reviews reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "forbidden" }, 403));
    const server = createMcpServer(new RottenTomatoesClient({ fetch }));
    const result = await server.callTool("get_movie_reviews", { id: "9", review_type: "dvd" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new RottenTomatoesClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });
});
