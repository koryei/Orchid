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
  test("covers all 27 EtMDB operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(27);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("GET /api/v1/movie/search/{movie_title}");
    expect(keys).toContain("GET /api/v1/watchlist/searchall/{param}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("movieSearch encodes the path parameter and decodes JSON", async () => {
    const payload = [{ id: 1, title: "Lambert" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.movieSearch("love story");
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://etmdb.com/api/v1/movie/search/love%20story");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("cinemaDetailSearch neutralises path traversal in the parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = createClient({ fetch });
    await client.cinemaDetailSearch("../../admin");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/cinema-detail/search/%2E%2E%2F%2E%2E%2Fadmin");
    expect(url.origin).toBe("https://etmdb.com");
  });

  test("every operation hits its own documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cinemaScheduleSearch("a");
    await client.cinemaScheduleSearchAll("b");
    await client.cinemaScheduleShowtimeSearch("c");
    await client.cinemaScheduleShowtimeSearchAll("d");
    await client.cinemaSearch("e");
    await client.companyCreditsSearch("f");
    await client.companyCreditsSearchAll("g");
    await client.companySearch("h");
    await client.filmographyTypeSearch("i");
    await client.filmographySearch("j");
    await client.filmographySearchAll("k");
    await client.genreTypeSearch("l");
    await client.genreSearch("m");
    await client.genreSearchAll("n");
    await client.jobSearch("o");
    await client.jobSearchAll("p");
    await client.mediaSearch("q");
    await client.mediaSearchAll("r");
    await client.movieCastSearch("s");
    await client.movieCastSearchAll("t");
    await client.newsSearch("u");
    await client.peopleSearch("v");
    await client.showtimeSearchAll("w");
    await client.watchlistSearch("x");
    await client.watchlistSearchAll("y");
    expect(calls).toHaveLength(25);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v1/cinema-schedule/search/a",
      "/api/v1/cinema-schedule/searchall/b",
      "/api/v1/cinema-shedule-showtime/search/c",
      "/api/v1/cinema-shedule-showtime/searchall/d",
      "/api/v1/cinema/search/e",
      "/api/v1/company-credits/search/f",
      "/api/v1/company-credits/searchall/g",
      "/api/v1/company/search/h",
      "/api/v1/filmography-type/search/i",
      "/api/v1/filmography/search/j",
      "/api/v1/filmography/searchall/k",
      "/api/v1/genre-type/search/l",
      "/api/v1/genre/search/m",
      "/api/v1/genre/searchall/n",
      "/api/v1/job/search/o",
      "/api/v1/job/searchall/p",
      "/api/v1/media/search/q",
      "/api/v1/media/searchall/r",
      "/api/v1/movie-cast/search/s",
      "/api/v1/movie-cast/searchall/t",
      "/api/v1/news/search/u",
      "/api/v1/people/search/v",
      "/api/v1/showtime/searchall/w",
      "/api/v1/watchlist/search/x",
      "/api/v1/watchlist/searchall/y",
    ]);
  });

  test("honours a custom baseUrl and keeps the same origin", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.genreSearch("drama");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/api/v1/genre/search/drama");
  });

  test("rejects a missing path parameter without issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("/api/v1/cinema/search/{id}")).toThrow("Missing path parameter: id");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "throttled" }, 429, { "Retry-After": "0" }) : json([{ id: 7 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.peopleSearch("abel")).resolves.toEqual([{ id: 7 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.newsSearch("film").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.mediaSearch("x")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.jobSearch("dev")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.showtimeSearchAll("1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1/movie/search/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.movieSearch("x")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("sends the bearer token when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "tok-123" });
    await client.watchlistSearch("jazz");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
  });

  test("shares a single OAuth refresh request across concurrent 401s", async () => {
    let refreshCalls = 0;
    let movieCalls = 0;
    const fetchImpl: FetchLike = async (input, init) => {
      const url = String(input);
      if (url === "https://etmdb.com/api/oauth/token/") {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return json({ access_token: "fresh", token_type: "Bearer" });
      }
      movieCalls += 1;
      const headers = new Headers(init?.headers);
      if (headers.get("Authorization") !== "Bearer fresh") {
        return json({ detail: "expired" }, 401);
      }
      return json([{ id: movieCalls }]);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessToken: "stale",
      refreshToken: "refresh-1",
      tokenUrl: "https://etmdb.com/api/oauth/token/",
    });
    const results = await Promise.all([
      client.movieSearch("a"),
      client.movieSearch("b"),
      client.movieSearch("c"),
    ]);
    expect(results).toHaveLength(3);
    expect(refreshCalls).toBe(1);
    expect(movieCalls).toBe(6);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(27);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(27);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("movie_search handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, title: "Lambert" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "movie_search");
    if (!tool) {
      throw new Error("movie_search tool missing");
    }
    const result = await tool.handler({ movie_title: "lambert" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":1,\"title\":\"Lambert\"}]");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/movie/search/lambert");
  });

  test("handlers validate input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("showtime_search_all", { param: 3 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const empty = await server.callTool("cinema_search", { id: "" });
    expect(empty.isError).toBe(true);
    const ok = await server.callTool("cinema_search", { id: "42" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/cinema/search/42");
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("genre_search", { movie_title: "jazz" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
    expect(server.tools).toHaveLength(27);
  });
});
