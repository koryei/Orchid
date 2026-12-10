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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /word.json/{word}/definitions");
    expect(keys).toContain("GET /words.json/search/{query}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDefinitions encodes the word path segment and forwards query params", async () => {
    const payload = [{ word: "cat", text: "A small furry animal", partOfSpeech: "noun" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getDefinitions({
      word: "cat dog",
      limit: 5,
      sourceDictionaries: ["ahd-5", "webster"],
      includeTags: "true",
    });
    expect(result).toEqual(payload as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v4/word.json/cat%20dog/definitions");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("sourceDictionaries")).toBe("ahd-5,webster");
    expect(url.searchParams.get("includeTags")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getScrabbleScore decodes a numeric body", async () => {
    const { fetch, calls } = mockFetch(() => json(7));
    const client = createClient({ fetch });
    await expect(client.getScrabbleScore({ word: "cat" })).resolves.toBe(7);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v4/word.json/cat/scrabbleScore");
  });

  test("searchWords puts the query in the path and remaining filters in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ totalResults: 0, searchResults: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.searchWords({ query: "c?t", caseSensitive: "true", limit: 3 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/words.json/search/c%3Ft");
    expect(url.searchParams.get("caseSensitive")).toBe("true");
    expect(url.searchParams.get("limit")).toBe("3");
    expect(url.searchParams.has("query")).toBe(false);
  });

  test("the client API key is appended as api_key unless overridden", async () => {
    const { fetch, calls } = mockFetch(() => json({ word: "cat" }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.getWordOfTheDay({ date: "2024-01-02" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api_key")).toBe("client-key");
    expect(url.searchParams.get("date")).toBe("2024-01-02");
  });

  test("getRandomWords forwards every filter as a query param", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, word: "cat" }]));
    const client = new OrchidClient({ fetch });
    const words = await client.getRandomWords({ minLength: 6, sortBy: "alpha", limit: 2 });
    expect(words).toEqual([{ id: 1, word: "cat" }] as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("minLength")).toBe("6");
    expect(url.searchParams.get("sortBy")).toBe("alpha");
    expect(url.searchParams.get("limit")).toBe("2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ word: "cat" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTopExample({ word: "cat" })).resolves.toEqual({ word: "cat" } as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEtymologies({ word: "cat" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPhrases({ word: "cat" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getHyphenation({ word: "cat" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAudio({ word: "cat" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/words.json/wordOfTheDay")).toThrow("Unsupported protocol");
  });

  test("builds same-origin URLs for the default base URL", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/words.json/wordOfTheDay", { date: "2024-01-02" });
    expect(url.origin).toBe("https://api.wordnik.com");
    expect(url.pathname).toBe("/v4/words.json/wordOfTheDay");
    expect(url.searchParams.get("date")).toBe("2024-01-02");
  });

  test("rejects empty path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.getDefinitions({ word: "" })).toThrow("Path parameter must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique and snake_cased operation ids", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(name).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });

  test("get_definitions handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ word: "cat", text: "feline" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_definitions");
    if (!tool) {
      throw new Error("get_definitions tool missing");
    }
    const result = await tool.handler({ word: "cat", limit: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"word\":\"cat\",\"text\":\"feline\"}]");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v4/word.json/cat/definitions");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_words", { query: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search_words", { query: "cat" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("word_of_the_day validates the date format", async () => {
    const { fetch } = mockFetch(() => json({ word: "cat" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const bad = await server.callTool("get_word_of_the_day", { date: "02/01/2024" });
    expect(bad.isError).toBe(true);
    const good = await server.callTool("get_word_of_the_day", { date: "2024-01-02" });
    expect(good.isError).toBeUndefined();
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });
});
