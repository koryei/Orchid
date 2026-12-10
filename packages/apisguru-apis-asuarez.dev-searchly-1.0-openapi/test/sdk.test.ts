import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SearchlyClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const similarityResponse = {
  error: false,
  message: "",
  response: {
    similarity_list: [
      {
        artist_name: "Miley Cyrus",
        artist_url: "https://example.test/miley",
        id: 234,
        index_id: 12,
        lyrics: "We were meant to be",
        percentage: 0.93,
        song_name: "Wrecking Ball",
        song_url: "https://example.test/wrecking-ball",
      },
    ],
  },
};

const songResponse = {
  error: false,
  message: "",
  response: { results: [{ id: 234, name: "Miley Cyrus - Wrecking Ball" }] },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /similarity/by_content",
      "GET /similarity/by_song",
      "GET /song/search",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SearchlyClient", () => {
  test("searchSongs sends the query string parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(songResponse));
    const client = new SearchlyClient({ fetch });
    const result = await client.searchSongs("Miley Cyrus");
    expect(result.response?.results?.[0]?.name).toBe("Miley Cyrus - Wrecking Ball");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://searchly.asuarez.dev");
    expect(url.pathname).toBe("/api/v1/song/search");
    expect(url.searchParams.get("query")).toBe("Miley Cyrus");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    await expect(client.searchSongs("  ")).rejects.toThrow("query must be a non-empty string");
  });

  test("searchSimilarityBySong sends song_id as an integer query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(similarityResponse));
    const client = createClient({ fetch });
    const result = await client.searchSimilarityBySong(234);
    expect(result.response?.similarity_list?.[0]?.percentage).toBe(0.93);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/similarity/by_song");
    expect(url.searchParams.get("song_id")).toBe("234");
    await expect(client.searchSimilarityBySong(-1)).rejects.toThrow("non-negative integer");
    await expect(client.searchSimilarityBySong(1.5)).rejects.toThrow("non-negative integer");
  });

  test("searchSimilarityByContent posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(similarityResponse));
    const client = new SearchlyClient({ fetch });
    const result = await client.searchSimilarityByContent("We were meant to be");
    expect(result.error).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ content: "We were meant to be" });
    await expect(client.searchSimilarityByContent("   ")).rejects.toThrow(
      "content must be a non-empty string"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(songResponse)
    );
    const client = new SearchlyClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.searchSongs("Miley Cyrus");
    expect(result.error).toBe(false);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new SearchlyClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchSongs("Miley Cyrus").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new SearchlyClient({ fetch, maxRetries: 3 });
    await expect(client.searchSimilarityBySong(1)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SearchlyClient({ fetch, maxRetries: 0 });
    await expect(client.searchSongs("Miley Cyrus")).rejects.toThrow("Malformed JSON response");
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
    const client = new SearchlyClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.searchSongs("Miley Cyrus", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const client = new SearchlyClient({
      fetch: mockFetch(() => json(songResponse)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.searchSongs("Miley Cyrus")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new SearchlyClient({ baseUrl: "ftp://example.test" }).buildUrl("/song/search")).toThrow(
      "Unsupported protocol"
    );
    const custom = new SearchlyClient({ baseUrl: "https://example.test/api/v1" });
    expect(custom.buildUrl("/song/search", {}, { query: "a b" }).toString()).toBe(
      "https://example.test/api/v1/song/search?query=a+b"
    );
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

  test("search_songs handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(songResponse));
    const tools = createMcpTools(new SearchlyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_songs");
    if (!tool) {
      throw new Error("search_songs tool missing");
    }
    const result = await tool.handler({ query: "Miley Cyrus" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(songResponse);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new SearchlyClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("search_similarity_by_song", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const badType = await server.callTool("search_similarity_by_song", { song_id: "234" });
    expect(badType.isError).toBe(true);
    const failure = await server.callTool("search_similarity_by_song", { song_id: 234 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("by_content handler posts and unknown tools return an error result", async () => {
    const { fetch, calls } = mockFetch(() => json(similarityResponse));
    const server = createMcpServer(new SearchlyClient({ fetch }));
    const ok = await server.callTool("search_similarity_by_content", { content: "lyrics here" });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-asuarez.dev-searchly-1.0-openapi");
  });
});
