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

const newsAnswer = {
  _type: "News",
  id: "https://api.cognitive.microsoft.com/bing/v7.0/news",
  webSearchUrl: "https://www.bing.com/news/search?q=microsoft",
  totalEstimatedMatches: 1200,
  value: [
    {
      _type: "NewsArticle",
      name: "Microsoft ships Orchid",
      url: "https://example.test/story",
      category: "Technology",
      headline: true,
      datePublished: "2024-01-02T03:04:05Z",
      wordCount: 320,
    },
  ],
};

const trendingAnswer = {
  _type: "TrendingTopics",
  value: [
    {
      _type: "News/Topic",
      name: "Orchid release",
      isBreakingNews: false,
      newsSearchUrl: "https://www.bing.com/news/search?q=Orchid",
      query: { text: "Orchid" },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /news",
      "GET /news/search",
      "GET /news/trendingtopics",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "News_Category",
      "News_Search",
      "News_Trending",
    ]);
  });
});

describe("OrchidClient", () => {
  test("getNewsCategory forwards category and headlineCount", async () => {
    const { fetch, calls } = mockFetch(() => json(newsAnswer));
    const client = new OrchidClient({ fetch });
    const result = await client.getNewsCategory({ category: "sports", headlineCount: 5, mkt: "en-US" });
    expect(result.totalEstimatedMatches).toBe(1200);
    expect(result.value[0]?.headline).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bing/v7.0/news");
    expect(url.searchParams.get("category")).toBe("sports");
    expect(url.searchParams.get("headlineCount")).toBe("5");
    expect(url.searchParams.get("mkt")).toBe("en-US");
    expect(calls[0]?.method).toBe("GET");
  });

  test("searchNews forwards q, freshness, sortBy, paging and headers", async () => {
    const { fetch, calls } = mockFetch(() => json(newsAnswer));
    const client = createClient({ fetch, subscriptionKey: "secret-key" });
    await client.searchNews({
      q: "microsoft",
      freshness: "Week",
      sortBy: "Date",
      count: 20,
      offset: 40,
      originalImg: true,
      textDecorations: true,
      textFormat: "Html",
      acceptLanguage: "en-US",
      clientIp: "10.0.0.1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bing/v7.0/news/search");
    expect(url.searchParams.get("q")).toBe("microsoft");
    expect(url.searchParams.get("freshness")).toBe("Week");
    expect(url.searchParams.get("sortBy")).toBe("Date");
    expect(url.searchParams.get("count")).toBe("20");
    expect(url.searchParams.get("offset")).toBe("40");
    expect(url.searchParams.get("originalImg")).toBe("true");
    expect(url.searchParams.get("textDecorations")).toBe("true");
    expect(url.searchParams.get("textFormat")).toBe("Html");
    const headers = calls[0]?.headers;
    expect(headers?.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(headers?.get("X-BingApis-SDK")).toBe("true");
    expect(headers?.get("Accept")).toBe("application/json");
    expect(headers?.get("Accept-Language")).toBe("en-US");
    expect(headers?.get("X-MSEdge-ClientIP")).toBe("10.0.0.1");
  });

  test("searchNews rejects an empty query before calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json(newsAnswer));
    const client = new OrchidClient({ fetch });
    await expect(client.searchNews({ q: "" })).rejects.toThrow("q is required");
    expect(calls).toHaveLength(0);
  });

  test("getTrendingTopics forwards since and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(trendingAnswer));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getTrendingTopics({ since: 1_700_000_000, sortBy: "Date" });
    expect(result.value[0]?.query?.text).toBe("Orchid");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/news/trendingtopics");
    expect(url.searchParams.get("since")).toBe("1700000000");
    expect(url.searchParams.get("sortBy")).toBe("Date");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(trendingAnswer));
    const client = new OrchidClient({ fetch });
    await client.getTrendingTopics({ cc: "", mkt: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ code: "RateLimitExceeded" }] }, 429, { "Retry-After": "0" }) : json(trendingAnswer)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTrendingTopics()).resolves.toEqual(trendingAnswer);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ errors: [{ code: "ServerError", message: "down" }] }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getNewsCategory().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: "ServerError", message: "down" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "InvalidRequest" }] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchNews({ q: "(" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTrendingTopics()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getNewsCategory({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/news")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(trendingAnswer));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getTrendingTopics()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /news",
      "GET /news/search",
      "GET /news/trendingtopics",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("news_category handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(newsAnswer));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "news_category");
    if (!tool) {
      throw new Error("news_category tool missing");
    }
    const result = await tool.handler({ category: "sports" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Microsoft ships Orchid");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("category")).toBe("sports");
  });

  test("news_search handler validates input and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() => json(newsAnswer));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("news_search", { q: "" });
    expect(invalid.isError).toBe(true);
    const missingQuery = await server.callTool("news_search", { count: 5 });
    expect(missingQuery.isError).toBe(true);
    const ok = await server.callTool("news_search", { q: "microsoft", count: 5, offset: 10 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("microsoft");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("offset")).toBe("10");
  });

  test("news_trending_topics handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: "ServerError" }] }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("news_trending_topics", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(trendingAnswer)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
