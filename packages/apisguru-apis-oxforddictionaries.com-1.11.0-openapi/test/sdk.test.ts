import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OxfordDictionariesClient,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const entryPayload = {
  metadata: { provider: "Oxford University Press" },
  results: [
    {
      id: "ace",
      language: "en",
      word: "ace",
      type: "headword",
      lexicalEntries: [
        {
          language: "en",
          lexicalCategory: "Noun",
          text: "ace",
          entries: [{ homographNumber: "100", senses: [{ definitions: ["a playing card"] }] }],
        },
      ],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /domains/{source_domains_language}/{target_domains_language}",
      "GET /domains/{source_language}",
      "GET /entries/{source_language}/{word_id}/sentences",
      "GET /entries/{source_lang}/{word_id}",
      "GET /entries/{source_lang}/{word_id}/antonyms",
      "GET /entries/{source_lang}/{word_id}/regions={region}",
      "GET /entries/{source_lang}/{word_id}/synonyms",
      "GET /entries/{source_lang}/{word_id}/synonyms;antonyms",
      "GET /entries/{source_lang}/{word_id}/{filters}",
      "GET /entries/{source_translation_language}/{word_id}/translations={target_translation_language}",
      "GET /filters",
      "GET /filters/{endpoint}",
      "GET /grammaticalFeatures/{source_language}",
      "GET /inflections/{source_lang}/{word_id}/{filters}",
      "GET /languages",
      "GET /lexicalcategories/{language}",
      "GET /regions/{source_language}",
      "GET /registers/{source_language}",
      "GET /registers/{source_register_language}/{target_register_language}",
      "GET /search/{source_lang}",
      "GET /search/{source_search_language}/translations={target_search_language}",
      "GET /stats/frequency/ngrams/{source_lang}/{corpus}/{ngram-size}/",
      "GET /stats/frequency/word/{source_lang}/",
      "GET /stats/frequency/words/{source_lang}/",
      "GET /wordlist/{source_lang}/{filters_advanced}",
      "GET /wordlist/{source_lang}/{filters_basic}",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(26);
  });
});

describe("OxfordDictionariesClient", () => {
  test("getEntry hits the entry path and sends the credentials headers", async () => {
    const { fetch, calls } = mockFetch(() => json(entryPayload));
    const client = new OxfordDictionariesClient({ fetch, appId: "id-1", appKey: "key-1" });
    const entry = await client.getEntry("en", "ace");
    expect(entry.results?.[0]?.word).toBe("ace");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://od-api-demo.oxforddictionaries.com/api/v1/entries/en/ace");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("app_id")).toBe("id-1");
    expect(calls[0]?.headers.get("app_key")).toBe("key-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("thesaurus and filter-suffixed paths keep their literal separators", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = createClient({ fetch });
    await client.getSynonymsAndAntonyms("en", "ace");
    await client.getEntryWithFilters("en", "ace", "grammaticalFeatures=singular,past;lexicalCategory=noun");
    await client.getEntryByRegion("en", "ace", "us");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v1/entries/en/ace/synonyms;antonyms",
      "/api/v1/entries/en/ace/grammaticalFeatures=singular,past;lexicalCategory=noun",
      "/api/v1/entries/en/ace/regions=us",
    ]);
  });

  test("search forwards optional query parameters and drops empty ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [{ id: "eye", word: "eye" }] }));
    const client = new OxfordDictionariesClient({ fetch });
    const result = await client.search("en", { q: "eye", prefix: true, limit: 10, regions: "" });
    expect(result.results?.[0]?.id).toBe("eye");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/search/en");
    expect(url.searchParams.get("q")).toBe("eye");
    expect(url.searchParams.get("prefix")).toBe("true");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.has("regions")).toBe(false);
  });

  test("languages and ngram endpoints build the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = new OxfordDictionariesClient({ fetch });
    await client.getLanguages({ sourceLanguage: "en" });
    await client.getNgramFrequencies("en", "nmc", 2, { tokens: "a word", limit: 5 });
    await client.getWordFrequency("en", { lemma: "test" });
    await client.getWordFrequencies("en", { sort: "-frequency", offset: 0 });
    const urls = calls.map((call) => new URL(call.url));
    expect(urls[0]?.pathname).toBe("/api/v1/languages");
    expect(urls[0]?.searchParams.get("sourceLanguage")).toBe("en");
    expect(urls[1]?.pathname).toBe("/api/v1/stats/frequency/ngrams/en/nmc/2/");
    expect(urls[1]?.searchParams.get("tokens")).toBe("a word");
    expect(urls[1]?.searchParams.get("limit")).toBe("5");
    expect(urls[2]?.pathname).toBe("/api/v1/stats/frequency/word/en/");
    expect(urls[2]?.searchParams.get("lemma")).toBe("test");
    expect(urls[3]?.pathname).toBe("/api/v1/stats/frequency/words/en/");
    expect(urls[3]?.searchParams.get("sort")).toBe("-frequency");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new OxfordDictionariesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getEntry("en", "../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getRegions("en/us")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/entries/{source_lang}/{word_id}", { source_lang: "en" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new OxfordDictionariesClient({ baseUrl: "ftp://example.test" }).buildUrl("/filters")).toThrow(
      "Unsupported protocol"
    );
    const client = new OxfordDictionariesClient({ baseUrl: "https://example.test/api/v1/" });
    expect(client.buildUrl("/filters").toString()).toBe("https://example.test/api/v1/filters");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ results: { entries: ["definitions"] } })
    );
    const client = new OxfordDictionariesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const filters = await client.getFilters();
    expect(filters.results?.entries).toEqual(["definitions"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OxfordDictionariesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new OxfordDictionariesClient({ fetch, maxRetries: 3 });
    await expect(client.getEntry("en", "nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OxfordDictionariesClient({ fetch, maxRetries: 0 });
    await expect(client.getFilters()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and honours the caller abort signal", async () => {
    const injecting = new OxfordDictionariesClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injecting.getFilters()).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const aborting: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OxfordDictionariesClient({ fetch: aborting, maxRetries: 0 });
    await expect(client.getFilters({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((entry) => entry.operationId));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_entry handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(entryPayload));
    const tools = createMcpTools(new OxfordDictionariesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_entry");
    if (!tool) {
      throw new Error("get_entry tool missing");
    }
    const result = await tool.handler({ sourceLang: "en", wordId: "ace" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").results[0].word).toBe("ace");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/entries/en/ace");
  });

  test("search validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "nope" }, 401));
    const server = createMcpServer(new OxfordDictionariesClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("search", { sourceLang: "not a lang" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("search", { sourceLang: "en", q: "eye" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("wordlist and filters handlers run end to end", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const server = createMcpServer(new OxfordDictionariesClient({ fetch }));
    const basic = await server.callTool("get_wordlist_basic", {
      sourceLang: "en",
      filtersBasic: "registers=Rare;domains=Art",
      limit: "5",
    });
    expect(basic.isError).toBeUndefined();
    const advanced = await server.callTool("get_wordlist_advanced", {
      sourceLang: "en",
      filtersAdvanced: "lexicalCategory=Noun;domains=sport",
      word_length: ">5,<10",
    });
    expect(advanced.isError).toBeUndefined();
    const filters = await server.callTool("get_filters_for_endpoint", { endpoint: "entries" });
    expect(filters.isError).toBeUndefined();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v1/wordlist/en/registers=Rare;domains=Art",
      "/api/v1/wordlist/en/lexicalCategory=Noun;domains=sport",
      "/api/v1/filters/entries",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("5");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("word_length")).toBe(">5,<10");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new OxfordDictionariesClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-oxforddictionaries.com-1.11.0-openapi");
    expect(server.version).toBe("1.11.0");
  });
});
