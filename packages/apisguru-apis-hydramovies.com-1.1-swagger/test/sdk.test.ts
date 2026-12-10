import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  decodeMovieCsv,
  parseCsv,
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

function csv(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/csv", ...headers },
  });
}

const SAMPLE_CSV = [
  "Title,Year,Genre,Summary,Poster,IMDB ID,IMDB Rating,Runtime,Language,YouTube Trailer",
  'The Shawshank Redemption,1994,Drama,"Two men forge a friendship, over decades",poster.jpg,tt0111161,9.3,142 min,English,trailer-key',
  "Forrest Gump,1994,Drama,Life is like a box of chocolates,poster2.jpg,tt0109830,8.8,142 min,English,trailer2",
].join("\n");

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /current-Movie-Data.csv&imdb_id={IMDBid}",
      "GET /current-Movie-Data.csv&movie_year={MovieYear}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("CSV decoding", () => {
  test("parses quoted fields containing commas and escaped quotes", () => {
    const rows = parseCsv('a,"b,c","d ""quoted"" e"\n1,2,3\n');
    expect(rows).toEqual([
      ["a", "b,c", 'd "quoted" e'],
      ["1", "2", "3"],
    ]);
  });

  test("decodeMovieCsv maps header rows onto movie records", () => {
    const result = decodeMovieCsv(SAMPLE_CSV);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]?.title).toBe("The Shawshank Redemption");
    expect(result.rows[0]?.imdbId).toBe("tt0111161");
    expect(result.rows[0]?.summary).toBe("Two men forge a friendship, over decades");
  });

  test("decodeMovieCsv treats headerless payloads as data rows", () => {
    const result = decodeMovieCsv("Movie A,2001,Action\n");
    expect(result.rows[0]?.title).toBe("Movie A");
    expect(result.rows[0]?.year).toBe("2001");
  });
});

describe("OrchidClient", () => {
  test("getMovieByImdbId fills the path template and decodes CSV", async () => {
    const { fetch, calls } = mockFetch(() => csv(SAMPLE_CSV));
    const client = new OrchidClient({ fetch });
    const result = await client.getMovieByImdbId("tt0111161");
    expect(result.rows).toHaveLength(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://hydramovies.com/api-v2/current-Movie-Data.csv&imdb_id=tt0111161"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toContain("text/csv");
  });

  test("getMovieByYear encodes the year and respects a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => csv(SAMPLE_CSV));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getMovieByYear("1994");
    expect(result.rows.map((movie) => movie.imdbId)).toEqual(["tt0111161", "tt0109830"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/current-Movie-Data.csv&movie_year=1994");
  });

  test("rejects empty identifiers before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => csv(SAMPLE_CSV));
    const client = new OrchidClient({ fetch });
    await expect(client.getMovieByImdbId("")).rejects.toThrow("Missing path parameter: IMDBid");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? csv("busy", 429, { "Retry-After": "0" }) : csv(SAMPLE_CSV)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getMovieByYear("1994");
    expect(result.rows).toHaveLength(2);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => csv("down", 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMovieByImdbId("tt0111161").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("down");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => csv("nope", 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMovieByYear("1994")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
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
      client.getMovieByYear("1994", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/current-Movie-Data.csv")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /current-Movie-Data.csv&imdb_id={IMDBid}",
      "GET /current-Movie-Data.csv&movie_year={MovieYear}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_movie_by_imdb_id handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => csv(SAMPLE_CSV));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_movie_by_imdb_id");
    if (!tool) {
      throw new Error("get_movie_by_imdb_id tool missing");
    }
    const result = await tool.handler({ imdbId: "tt0111161" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.count).toBe(2);
    expect(payload.movies[0].imdbId).toBe("tt0111161");
  });

  test("get_movie_by_year validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => csv("nope", 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_movie_by_year", { movieYear: "19" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_movie_by_year", { movieYear: "1994" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => csv(SAMPLE_CSV)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
