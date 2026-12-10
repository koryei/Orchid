import { describe, expect, test } from "bun:test";
import { ApiError, BooksClient, SDK_ENDPOINTS, createClient, fillPath, type FetchLike } from "../src/client";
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

const okEnvelope = { copyright: "Copyright (c) 2016 The New York Times Company.", status: "OK", num_results: 1 };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /lists.{format}",
      "GET /lists/best-sellers/history.json",
      "GET /lists/names.{format}",
      "GET /lists/overview.{format}",
      "GET /lists/{date}/{list}.json",
      "GET /reviews.{format}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes and encodes every placeholder", () => {
    expect(fillPath("/lists/{date}/{list}.json", { date: "2016-01-03", list: "trade fiction" })).toBe(
      "/lists/2016-01-03/trade%20fiction.json"
    );
    expect(() => fillPath("/lists/{date}/{list}.json", { date: "2016-01-03" })).toThrow(
      "Missing path parameter: list"
    );
  });
});

describe("BooksClient", () => {
  test("getListNames fills the format path parameter and appends the api key", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...okEnvelope, results: [] }));
    const client = new BooksClient({ fetch, apiKey: "secret-key" });
    const response = await client.getListNames({ format: "json" });
    expect(response.status).toBe("OK");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.nytimes.com");
    expect(url.pathname).toBe("/svc/books/v3/lists/names.json");
    expect(url.searchParams.get("api-key")).toBe("secret-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBestSellerList forwards every query filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...okEnvelope, results: [{ rank: 5 }] }));
    const client = createClient({ fetch });
    const response = await client.getBestSellerList({
      format: "json",
      list: "hardcover-fiction",
      weeksOnList: 2,
      bestsellersDate: "2016-03-05",
      date: "2016-03-20",
      isbn: "9780553391923",
      publishedDate: "2016-03-20",
      rank: 5,
      rankLastWeek: 2,
      offset: 20,
      sortOrder: "DESC",
    });
    expect(response.num_results).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/books/v3/lists.json");
    expect(url.searchParams.get("list")).toBe("hardcover-fiction");
    expect(url.searchParams.get("weeks-on-list")).toBe("2");
    expect(url.searchParams.get("bestsellers-date")).toBe("2016-03-05");
    expect(url.searchParams.get("date")).toBe("2016-03-20");
    expect(url.searchParams.get("isbn")).toBe("9780553391923");
    expect(url.searchParams.get("published-date")).toBe("2016-03-20");
    expect(url.searchParams.get("rank")).toBe("5");
    expect(url.searchParams.get("rank-last-week")).toBe("2");
    expect(url.searchParams.get("offset")).toBe("20");
    expect(url.searchParams.get("sort-order")).toBe("DESC");
  });

  test("getListByDate encodes both path parameters and sends query filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...okEnvelope, results: { books: [] } }));
    const client = new BooksClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getListByDate({
      date: "2016-01-03",
      list: "trade fiction paperback",
      rank: "1",
      offset: 40,
      sortOrder: "ASC",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/lists/2016-01-03/trade%20fiction%20paperback.json");
    expect(url.searchParams.get("rank")).toBe("1");
    expect(url.searchParams.get("offset")).toBe("40");
    expect(url.searchParams.get("sort-order")).toBe("ASC");
  });

  test("getBestSellerHistory, getOverview and getReviews hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...okEnvelope, results: [] }));
    const client = new BooksClient({ fetch, apiKey: "k" });
    await client.getBestSellerHistory({ author: "Sophia Amoruso", title: "#GIRLBOSS" });
    await client.getOverview({ format: "jsonp", publishedDate: "2013-05-22" });
    await client.getReviews({ format: "json", isbn: 9780307476463, author: "Haruki Murakami" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/svc/books/v3/lists/best-sellers/history.json",
      "/svc/books/v3/lists/overview.jsonp",
      "/svc/books/v3/reviews.json",
    ]);
    const history = new URL(calls[0]?.url ?? "");
    expect(history.searchParams.get("author")).toBe("Sophia Amoruso");
    expect(history.searchParams.get("title")).toBe("#GIRLBOSS");
    const overview = new URL(calls[1]?.url ?? "");
    expect(overview.searchParams.get("published_date")).toBe("2013-05-22");
    const reviews = new URL(calls[2]?.url ?? "");
    expect(reviews.searchParams.get("isbn")).toBe("9780307476463");
    expect(reviews.searchParams.get("author")).toBe("Haruki Murakami");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ...okEnvelope, results: [] })
    );
    const client = new BooksClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getListNames({ format: "json" })).resolves.toMatchObject({ status: "OK" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new BooksClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOverview({ format: "json" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new BooksClient({ fetch, maxRetries: 3 });
    await expect(client.getReviews({ format: "json" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new BooksClient({ fetch, maxRetries: 0 });
    await expect(client.getListNames({ format: "json" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new BooksClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getListNames({ format: "json", signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and unresolved path templates", () => {
    const client = new BooksClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/lists/names.json")).toThrow("Unsupported protocol");
    const client2 = new BooksClient({ fetch: mockFetch(() => json(okEnvelope)).fetch });
    expect(() => client2.buildUrl("/lists/{missing}.json")).toThrow("Missing path parameter");
  });

  test("headers containing CRLF are rejected before the request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(okEnvelope));
    const client = new BooksClient({ fetch, headers: { "X-Trace": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getListNames({ format: "json" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS).toHaveLength(6);
  });

  test("get_list_names handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ ...okEnvelope, results: [{ list_name: "Fiction" }] }));
    const tools = createMcpTools(new BooksClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_list_names");
    if (!tool) {
      throw new Error("get_list_names tool missing");
    }
    const result = await tool.handler({ format: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Fiction");
  });

  test("get_best_seller_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new BooksClient({ fetch }));
    const invalid = await server.callTool("get_best_seller_list", { format: "xml" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_best_seller_list", { format: "json", list: "hardcover-fiction" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_list_by_date rejects invalid dates before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...okEnvelope }));
    const server = createMcpServer(new BooksClient({ fetch }));
    const result = await server.callTool("get_list_by_date", { date: "03/01/2016", list: "fiction" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new BooksClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
