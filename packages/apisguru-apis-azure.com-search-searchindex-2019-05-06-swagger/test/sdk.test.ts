import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  AUTOCOMPLETE_RESULT,
  BASE_URL,
  COUNT_VALUE,
  DOCUMENT,
  DOC_KEY,
  INDEX_RESULT,
  SEARCH_RESULT,
  SUGGEST_RESULT,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const INDEX_ROOT = "/indexes('myindex')";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /docs",
      "GET /docs('{key}')",
      "GET /docs/$count",
      "GET /docs/search.autocomplete",
      "POST /docs/search.index",
      "POST /docs/search.post.autocomplete",
      "POST /docs/search.post.search",
      "POST /docs/search.post.suggest",
      "GET /docs/search.suggest",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(9);
  });
});

describe("OrchidClient", () => {
  test("searchGet serializes query parameters and sends api-key plus api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_RESULT));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, apiKey: "search-key" });
    const result = await client.searchGet({
      search: "nice hotels",
      count: true,
      facets: ["category,count:10,sort:count"],
      filter: "rating gt 10",
      highlight: ["title"],
      orderby: ["search.score() desc", "rating desc"],
      queryType: "simple",
      searchFields: ["title", "description"],
      searchMode: "any",
      select: ["docId", "title"],
      skip: 100,
      top: 10,
    });
    expect(result["@odata.count"]).toBe(25);
    expect(result.value?.[0]?.["@search.score"]).toBe(1.5);
    expect(calls).toHaveLength(1);
    const url = calls[0]?.url;
    expect(url?.origin).toBe("https://myservice.search.windows.net");
    expect(url?.pathname).toBe(`${INDEX_ROOT}/docs`);
    expect(url?.searchParams.get("search")).toBe("nice hotels");
    expect(url?.searchParams.get("$count")).toBe("true");
    expect(url?.searchParams.get("facet")).toBe("category,count:10,sort:count");
    expect(url?.searchParams.get("$filter")).toBe("rating gt 10");
    expect(url?.searchParams.get("highlight")).toBe("title");
    expect(url?.searchParams.get("$orderby")).toBe("search.score() desc,rating desc");
    expect(url?.searchParams.get("queryType")).toBe("simple");
    expect(url?.searchParams.get("searchFields")).toBe("title,description");
    expect(url?.searchParams.get("searchMode")).toBe("any");
    expect(url?.searchParams.get("$select")).toBe("docId,title");
    expect(url?.searchParams.get("$skip")).toBe("100");
    expect(url?.searchParams.get("$top")).toBe("10");
    expect(url?.searchParams.get("api-version")).toBe("2019-05-06");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("api-key")).toBe("search-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchGet omits unset query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_RESULT));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    await client.searchGet();
    const url = calls[0]?.url;
    expect([...(url?.searchParams.keys() ?? [])]).toEqual(["api-version"]);
  });

  test("getDocument interpolates the key into the OData path and forwards $select", async () => {
    const { fetch, calls } = mockFetch(() => json(DOCUMENT));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    const doc = await client.getDocument(DOC_KEY, ["docId", "title"]);
    expect(doc.title).toBe("Nice Hotel");
    expect(calls[0]?.url.pathname).toBe(`${INDEX_ROOT}/docs('1')`);
    expect(calls[0]?.url.searchParams.get("$select")).toBe("docId,title");
    expect(calls[0]?.method).toBe("GET");
  });

  test("countDocuments returns the numeric document count", async () => {
    const { fetch, calls } = mockFetch(() => json(COUNT_VALUE));
    const client = createClient({ fetch, baseUrl: BASE_URL });
    const count = await client.countDocuments();
    expect(count).toBe(427);
    expect(calls[0]?.url.pathname).toBe(`${INDEX_ROOT}/docs/$count`);
  });

  test("indexDocuments posts the batch as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(INDEX_RESULT));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    const batch = { value: [{ "@search.action": "upload" as const, docId: "1" }] };
    const result = await client.indexDocuments(batch);
    expect(result.value?.[0]?.status).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${INDEX_ROOT}/docs/search.index`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(batch);
  });

  test("autocompleteGet and autocompletePost target their respective paths", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTOCOMPLETE_RESULT));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    const getResult = await client.autocompleteGet({
      search: "washington medic",
      suggesterName: "sg",
      autocompleteMode: "oneTerm",
      top: 5,
    });
    expect(getResult.value).toHaveLength(2);
    const postResult = await client.autocompletePost({
      search: "washington medic",
      suggesterName: "sg",
    });
    expect(postResult.value?.[0]?.text).toBe("medicaid");
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${INDEX_ROOT}/docs/search.autocomplete`,
      `POST ${INDEX_ROOT}/docs/search.post.autocomplete`,
    ]);
    expect(calls[0]?.url.searchParams.get("suggesterName")).toBe("sg");
    expect(calls[0]?.url.searchParams.get("autocompleteMode")).toBe("oneTerm");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ search: "washington medic", suggesterName: "sg" });
  });

  test("searchPost and suggestPost send their request bodies", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("search.post.suggest") ? json(SUGGEST_RESULT) : json(SEARCH_RESULT)
    );
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    const search = await client.searchPost({ search: "nice hotels", top: 8, count: true });
    expect(search.value).toHaveLength(1);
    const suggest = await client.suggestPost({ search: "hote", suggesterName: "sg" });
    expect(suggest["@search.coverage"]).toBe(80);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${INDEX_ROOT}/docs/search.post.search`,
      `${INDEX_ROOT}/docs/search.post.suggest`,
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ search: "nice hotels", top: 8, count: true });
  });

  test("suggestGet requires search text and suggester name in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json(SUGGEST_RESULT));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL });
    const result = await client.suggestGet({
      search: "hote",
      suggesterName: "sg",
      filter: "rating gt 10",
      orderby: ["search.score() desc"],
      select: ["docId", "title"],
      top: 10,
    });
    expect(result.value?.[0]?.["@search.text"]).toBe("Nice <em>Hotel</em>");
    const url = calls[0]?.url;
    expect(url?.pathname).toBe(`${INDEX_ROOT}/docs/search.suggest`);
    expect(url?.searchParams.get("search")).toBe("hote");
    expect(url?.searchParams.get("suggesterName")).toBe("sg");
    expect(url?.searchParams.get("$filter")).toBe("rating gt 10");
    expect(url?.searchParams.get("$orderby")).toBe("search.score() desc");
    expect(url?.searchParams.get("$select")).toBe("docId,title");
    expect(url?.searchParams.get("$top")).toBe("10");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "429" } }, 429, { "Retry-After": "0" }) : json(SEARCH_RESULT)
    );
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchGet({ search: "*" })).resolves.toEqual(SEARCH_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.countDocuments().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, maxRetries: 3 });
    await expect(client.getDocument(DOC_KEY)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: BASE_URL, maxRetries: 0 });
    await expect(client.searchGet()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: BASE_URL });
    expect(() => client.buildUrl("/docs('{key}')", { key: "../other" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/docs('{key}')", { key: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/docs('{key}')", { key: "" })).toThrow("Missing required path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/docs")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, baseUrl: BASE_URL, maxRetries: 0 });
    await expect(client.searchGet({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_RESULT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      baseUrl: BASE_URL,
      apiKey: async () => {
        refreshes += 1;
        return `key-${refreshes}`;
      },
    });
    await client.searchGet();
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("api-key")).toBe("key-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("documents_search_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const tool = tools.find((entry) => entry.name === "documents_search_get");
    if (!tool) {
      throw new Error("documents_search_get tool missing");
    }
    const result = await tool.handler({ search: "nice hotels", top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SEARCH_RESULT));
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("documents_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const invalid = await server.callTool("documents_get", { key: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("documents_get", { key: DOC_KEY });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("documents_index, documents_count and documents_autocomplete_post round-trip", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("$count")) return json(COUNT_VALUE);
      if (url.pathname.endsWith("search.index")) return json(INDEX_RESULT, 207);
      return json(AUTOCOMPLETE_RESULT);
    });
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const indexed = await server.callTool("documents_index", {
      batch: { value: [{ "@search.action": "upload", docId: "1" }] },
    });
    expect(indexed.isError).toBeUndefined();
    expect(JSON.parse(indexed.content[0]?.text ?? "{}").value[0].statusCode).toBe(200);
    const counted = await server.callTool("documents_count", {});
    expect(counted.content[0]?.text).toBe("427");
    const completed = await server.callTool("documents_autocomplete_post", {
      request: { search: "washington medic", suggesterName: "sg" },
    });
    expect(completed.isError).toBeUndefined();
    expect(JSON.parse(completed.content[0]?.text ?? "{}").value[0].text).toBe("medicaid");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${INDEX_ROOT}/docs/search.index`,
      `${INDEX_ROOT}/docs/$count`,
      `${INDEX_ROOT}/docs/search.post.autocomplete`,
    ]);
  });

  test("documents_search_post, documents_suggest_post and documents_suggest_get dispatch correctly", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("search.post.search") ? json(SEARCH_RESULT) : json(SUGGEST_RESULT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, baseUrl: BASE_URL }));
    const searched = await server.callTool("documents_search_post", { request: { search: "nice hotels" } });
    expect(searched.isError).toBeUndefined();
    const suggested = await server.callTool("documents_suggest_post", {
      request: { search: "hote", suggesterName: "sg" },
    });
    expect(suggested.isError).toBeUndefined();
    const suggestedGet = await server.callTool("documents_suggest_get", { search: "hote", suggesterName: "sg" });
    expect(suggestedGet.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${INDEX_ROOT}/docs/search.post.search`,
      `POST ${INDEX_ROOT}/docs/search.post.suggest`,
      `GET ${INDEX_ROOT}/docs/search.suggest`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
