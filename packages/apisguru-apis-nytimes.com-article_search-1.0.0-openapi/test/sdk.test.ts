import { describe, expect, test } from "bun:test";
import { ApiError, NytClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SEARCH_PAYLOAD = {
  status: "OK",
  copyright: "Copyright (c) 2024 The New York Times Company.",
  response: {
    docs: [
      {
        _id: "nyt://article/1",
        web_url: "https://www.nytimes.com/2024/01/01/climate/example.html",
        snippet: "A warming ocean.",
        headline: { main: "Oceans Warm", kicker: "Climate" },
        pub_date: "2024-01-01T00:00:00Z",
        word_count: "120",
      },
    ],
    meta: { hits: 1, offset: 0, time: 7 },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /articlesearch.json"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("articleSearch");
  });
});

describe("NytClient", () => {
  test("articleSearch hits the documented path and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new NytClient({ fetch, apiKey: "test-key" });
    const result = await client.articleSearch({ q: "climate" });
    expect(result.response?.docs?.[0]?.headline?.main).toBe("Oceans Warm");
    expect(result.response?.meta?.hits).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://api.nytimes.com/svc/search/v2/articlesearch.json?q=climate&api-key=test-key"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards every documented query parameter using its wire name", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = createClient({ fetch });
    await client.articleSearch({
      q: "jazz",
      fq: 'section_name:("Arts")',
      beginDate: "20200101",
      endDate: "20201231",
      sort: "newest",
      fl: "web_url,headline",
      hl: true,
      page: 2,
      facetField: "section_name,day_of_week",
      facetFilter: true,
      apiKey: "per-call-key",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/search/v2/articlesearch.json");
    expect(url.searchParams.get("q")).toBe("jazz");
    expect(url.searchParams.get("fq")).toBe('section_name:("Arts")');
    expect(url.searchParams.get("begin_date")).toBe("20200101");
    expect(url.searchParams.get("end_date")).toBe("20201231");
    expect(url.searchParams.get("sort")).toBe("newest");
    expect(url.searchParams.get("fl")).toBe("web_url,headline");
    expect(url.searchParams.get("hl")).toBe("true");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("facet_field")).toBe("section_name,day_of_week");
    expect(url.searchParams.get("facet_filter")).toBe("true");
    expect(url.searchParams.get("api-key")).toBe("per-call-key");
  });

  test("omits undefined and empty query parameters and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new NytClient({ fetch, baseUrl: "https://example.test/svc/search/v2/" });
    await client.articleSearch({ q: "", fl: undefined, hl: false });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/svc/search/v2/articlesearch.json");
    expect([...url.searchParams.keys()]).toEqual(["hl"]);
    expect(url.searchParams.get("hl")).toBe("false");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json(SEARCH_PAYLOAD)
    );
    const client = new NytClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.articleSearch({ q: "ocean" });
    expect(result.status).toBe("OK");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ fault: { detail: "down" } }, 503));
    const client = new NytClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.articleSearch({ q: "ocean" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ fault: { detail: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ fault: { detail: "invalid api-key" } }, 401));
    const client = new NytClient({ fetch, maxRetries: 3 });
    await expect(client.articleSearch({ q: "(" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NytClient({ fetch, maxRetries: 0 });
    await expect(client.articleSearch()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NytClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.articleSearch({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new NytClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/articlesearch.json")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new NytClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.articleSearch()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["GET /articlesearch.json"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ page: 99 }).success).toBe(false);
    }
  });

  test("article_search handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const tools = createMcpTools(new NytClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "article_search");
    if (!tool) {
      throw new Error("article_search tool missing");
    }
    const result = await tool.handler({ q: "ocean", page: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Oceans Warm");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("api-key")).toBe("k");
  });

  test("article_search handler rejects invalid input", async () => {
    const { fetch } = mockFetch(() => json(SEARCH_PAYLOAD));
    const server = createMcpServer(new NytClient({ fetch }));
    const invalid = await server.callTool("article_search", { beginDate: "2020-01-01" });
    expect(invalid.isError).toBe(true);
    const sorted = await server.callTool("article_search", { sort: "random" });
    expect(sorted.isError).toBe(true);
  });

  test("article_search handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ fault: { detail: "boom" } }, 500));
    const server = createMcpServer(new NytClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("article_search", { q: "jazz" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new NytClient({ fetch: mockFetch(() => json(SEARCH_PAYLOAD)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
