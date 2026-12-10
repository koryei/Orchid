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

const SPEC_OPERATIONS = [
  "GET /article-reviews",
  "GET /article-reviews-summaries",
  "GET /article-reviews-summaries/{articleModelId}",
  "GET /article-reviews/{reviewId}",
  "GET /articles",
  "GET /articles/{articleId}",
  "GET /articles/{articleId}/media",
  "GET /articles/{articleId}/reviews",
  "GET /articles/{articleId}/reviews-summary",
  "GET /articles/{articleId}/units",
  "GET /articles/{articleId}/units/{unitId}",
  "GET /brands",
  "GET /brands/{key}",
  "GET /categories",
  "GET /categories/{key}",
  "GET /domains",
  "GET /facets",
  "GET /filters",
  "GET /filters/{filterName}",
  "GET /recommendations/{articleIds}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_OPERATIONS);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SPEC_OPERATIONS.length);
  });
});

describe("OrchidClient", () => {
  test("getArticle builds the path and sends default headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "BE824G002-C11", name: "Top" }));
    const client = new OrchidClient({ fetch });
    const article = await client.getArticle("BE824G002-C11");
    expect(article.id).toBe("BE824G002-C11");
    expect(calls[0]?.url).toBe("https://api.zalando.com/articles/BE824G002-C11");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en-GB");
  });

  test("searchArticles forwards exploded array filters and paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: [], page: 1, size: 0, totalElements: 0, totalPages: 0 }));
    const client = createClient({ fetch });
    await client.searchArticles({
      color: ["red", "blue"],
      brand: ["N12"],
      ageGroup: ["kids", "adult"],
      sale: ["sale"],
      page: 2,
      pageSize: 50,
      sort: "pricedesc",
      fullText: "dress",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/articles");
    expect(url.searchParams.getAll("color")).toEqual(["red", "blue"]);
    expect(url.searchParams.getAll("brand")).toEqual(["N12"]);
    expect(url.searchParams.getAll("ageGroup")).toEqual(["kids", "adult"]);
    expect(url.searchParams.getAll("sale")).toEqual(["sale"]);
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("sort")).toBe("pricedesc");
    expect(url.searchParams.get("fullText")).toBe("dress");
  });

  test("getCategory joins a style:simple array path and encodes segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ key: "women" }));
    const client = new OrchidClient({ fetch });
    await client.getCategory(["women", "shoes"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/categories/women,shoes");
    await client.getBrand("a/b c");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/brands/a/b%20c");
  });

  test("getRecommendations passes maxResults and the article ids path", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "TC021A00J-A11" }]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getRecommendations(["TC021A00J-A11", "AN621C0S5-K11"], { maxResults: "3" });
    expect(result).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/recommendations/TC021A00J-A11,AN621C0S5-K11");
    expect(url.searchParams.get("maxResults")).toBe("3");
  });

  test("getDomains sends no query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ countryCode: "GB" }]));
    const client = new OrchidClient({ fetch });
    const domains = await client.getDomains();
    expect(domains).toHaveLength(1);
    expect([...new URL(calls[0]?.url ?? "").searchParams.keys()]).toEqual([]);
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: [] }));
    const client = new OrchidClient({ fetch });
    await client.getFilters({ fields: undefined, acceptLanguage: undefined });
    expect([...new URL(calls[0]?.url ?? "").searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ name: "color" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFilters()).resolves.toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getArticle("X").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getArticleReviewsSummary("K4411C00Y")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getArticleUnits("BE824G002-C11")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getFilters({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and foreign origins", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/domains")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://api.zalando.com" }).buildUrl("https://evil.test/domains")).toThrow(
      "URL origin mismatch"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getFilters()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SPEC_OPERATIONS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_domains handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ countryCode: "DE", languageCode: "de" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_domains");
    if (!tool) {
      throw new Error("get_domains tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"countryCode\":\"DE\",\"languageCode\":\"de\"}]");
  });

  test("get_article_unit handler validates input and forwards both path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "AN621C0S5-K110420000", size: "16" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_article_unit", { articleId: "AN621C0S5-K11" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_article_unit", { articleId: "AN621C0S5-K11", unitId: "AN621C0S5-K110420000" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/articles/AN621C0S5-K11/units/AN621C0S5-K110420000");
  });

  test("search_articles handler forwards filters to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ content: [], totalElements: 0 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("search_articles", { brand: ["N12"], color: ["red"], pageSize: 10 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("brand")).toEqual(["N12"]);
    expect(url.searchParams.getAll("color")).toEqual(["red"]);
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("get_article_reviews handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ status: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_article_reviews", { articleModelId: ["EW012B00C"] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});
