import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DocumentSearchResult,
  type FetchLike,
  type SearchDocument,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SEARCH_RESULT: DocumentSearchResult = {
  "@odata.count": 25,
  "@search.coverage": 80,
  "@search.facets": { category: [{ count: 1, value: "Economy" }] },
  value: [
    { "@search.score": 1.5, description: "Cheapest hotel in town", docId: "1", title: "Nice Hotel" },
    { "@search.score": 0.7, description: "Best hotel in town", docId: "2", title: "Fancy Hotel" },
  ],
};

const DOCUMENT: SearchDocument = { description: "Cheapest hotel in town", docId: "1", title: "Nice Hotel" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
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
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchDocuments serialises query parameters and headers", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_RESULT));
    const client = new OrchidClient({ fetch, apiKey: "key-value" });
    const result = await client.searchDocuments({
      search: "nice hotels",
      count: true,
      facet: ["category,count:10", "rating"],
      filter: "rating gt 10",
      highlight: ["title"],
      orderby: ["search.score() desc", "rating desc"],
      queryType: "simple",
      searchFields: ["title", "description"],
      searchMode: "any",
      select: ["docId", "title"],
      skip: 100,
      top: 10,
      clientRequestId: "a2b7c1f4-0000-4000-8000-000000000000",
    });
    expect(result.value).toHaveLength(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/docs");
    expect(url.searchParams.get("search")).toBe("nice hotels");
    expect(url.searchParams.get("$count")).toBe("true");
    expect(url.searchParams.getAll("facet").length).toBeGreaterThanOrEqual(1);
    expect(url.searchParams.get("facet")).toBe("category,count:10,rating");
    expect(url.searchParams.get("$filter")).toBe("rating gt 10");
    expect(url.searchParams.get("$orderby")).toBe("search.score() desc,rating desc");
    expect(url.searchParams.get("searchFields")).toBe("title,description");
    expect(url.searchParams.get("$select")).toBe("docId,title");
    expect(url.searchParams.get("$skip")).toBe("100");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("api-version")).toBe("2019-05-06-Preview");
    expect(calls[0]?.headers.get("api-key")).toBe("key-value");
    expect(calls[0]?.headers.get("client-request-id")).toBe("a2b7c1f4-0000-4000-8000-000000000000");
  });

  test("getDocument encodes the key inside the OData path", async () => {
    const { fetch, calls } = mockFetch(() => json(DOCUMENT));
    const client = createClient({ fetch });
    const result = await client.getDocument({ key: "my key/slash", select: ["docId", "title"] });
    expect(result).toEqual(DOCUMENT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/docs('my%20key%2Fslash')");
    expect(url.searchParams.get("$select")).toBe("docId,title");
  });

  test("countDocuments returns a numeric count", async () => {
    const { fetch, calls } = mockFetch(() => json(427));
    const client = new OrchidClient({ fetch });
    await expect(client.countDocuments()).resolves.toBe(427);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/docs/$count");
  });

  test("autocompleteGet sends required parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ text: "medicaid", queryPlusText: "washington medicaid" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.autocompleteGet({
      search: "washington medic",
      suggesterName: "sg",
      autocompleteMode: "oneTerm",
      top: 3,
    });
    expect(result.value?.[0]?.text).toBe("medicaid");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/docs/search.autocomplete");
    expect(url.searchParams.get("search")).toBe("washington medic");
    expect(url.searchParams.get("suggesterName")).toBe("sg");
    expect(url.searchParams.get("autocompleteMode")).toBe("oneTerm");
    expect(url.searchParams.get("$top")).toBe("3");
  });

  test("indexDocuments posts a JSON batch", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ key: "1", status: true, statusCode: 200 }] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.indexDocuments({
      body: { value: [{ "@search.action": "upload", key: "1", title: "Nice Hotel" }] },
    });
    expect(result.value?.[0]?.status).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      value: [{ "@search.action": "upload", key: "1", title: "Nice Hotel" }],
    });
  });

  test("post operations send their request bodies", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("autocomplete")) {
        return json({ value: [{ text: "medicine" }] });
      }
      if (url.pathname.endsWith("search")) {
        return json(SEARCH_RESULT);
      }
      return json({ value: [{ "@search.text": "Nice Hotel", docId: "1" }] });
    });
    const client = new OrchidClient({ fetch });
    await client.autocompletePost({ body: { search: "medic", suggesterName: "sg" } });
    await client.searchPost({ body: { search: "nice hotels", top: 2 } });
    await client.suggestPost({ body: { search: "hote", suggesterName: "sg" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/docs/search.post.autocomplete");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/docs/search.post.search");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/docs/search.post.suggest");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ search: "nice hotels", top: 2 });
  });

  test("suggestGet sends search text, suggester and select list", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ "@search.text": "Nice Hotel", docId: "1" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.suggestGet({
      search: "hote",
      suggesterName: "sg",
      select: ["docId", "title"],
      orderby: ["search.score() desc"],
      top: 10,
    });
    expect(result.value?.[0]?.["@search.text"]).toBe("Nice Hotel");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/docs/search.suggest");
    expect(url.searchParams.get("search")).toBe("hote");
    expect(url.searchParams.get("suggesterName")).toBe("sg");
    expect(url.searchParams.get("$select")).toBe("docId,title");
    expect(url.searchParams.get("$orderby")).toBe("search.score() desc");
    expect(url.searchParams.get("$top")).toBe("10");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(SEARCH_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchDocuments()).resolves.toEqual(SEARCH_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.suggestGet({ search: "a", suggesterName: "sg" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 404, title: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.countDocuments()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchDocuments()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/docs")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.getDocument({ key: "" })).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SEARCH_RESULT));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchDocuments({ clientRequestId: "a\r\nX-Evil: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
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
    await expect(client.searchDocuments({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(keys).toContain("GET /docs");
    expect(keys).toContain("POST /docs/search.index");
    expect(keys).toContain("GET /docs/search.suggest");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_documents handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SEARCH_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_documents");
    if (!tool) {
      throw new Error("search_documents tool missing");
    }
    const result = await tool.handler({ search: "nice hotels", top: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SEARCH_RESULT));
  });

  test("get_document validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ status: 401, title: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_document", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("get_document", { key: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("count_documents returns the count, unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(42));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("count_documents", {});
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("42");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });

  test("index_documents handler posts the batch", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ key: "1", status: true, statusCode: 200 }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "index_documents");
    if (!tool) {
      throw new Error("index_documents tool missing");
    }
    const result = await tool.handler({
      body: { value: [{ "@search.action": "mergeOrUpload", key: "1", title: "Nice Hotel" }] },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      value: [{ "@search.action": "mergeOrUpload", key: "1", title: "Nice Hotel" }],
    });
  });
});
