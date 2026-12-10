import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /",
      "GET /v1/crawl/{query}",
      "GET /v1/images/{query}",
      "GET /v1/news/{query}",
      "GET /v1/search/{query}",
      "POST /v1/serp/",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getStatus hits the API root and decodes the status flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.getStatus();
    expect(result).toEqual({ status: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.goog.io/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the apikey header when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: true }));
    const client = createClient({ fetch, apiKey: "test-key" });
    await client.getStatus();
    expect(calls[0]?.headers.get("apikey")).toBe("test-key");
  });

  test("crawl URL-encodes the query path segment", async () => {
    const payload = { answer: null, results: ["<html></html>"], total: null };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.crawl("q=united states&hl=en");
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/crawl/q%3Dunited%20states%26hl%3Den");
  });

  test("images, news and search target their own paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.startsWith("/v1/images")) {
        return json({
          answers: [],
          image_results: [{ image: { alt: "coffee", src: "https://img.test/c.png" } }],
          results: [],
          total: 1,
        });
      }
      if (url.pathname.startsWith("/v1/news")) {
        return json({ entries: [{ title: "headline" }], feed: { title: "news" } });
      }
      return json({ answer: null, results: [{ title: "Instagram", link: "https://instagram.com" }], total: "93" });
    });
    const client = new OrchidClient({ fetch });
    const images = await client.images("coffee");
    expect(images.image_results?.[0]?.image?.alt).toBe("coffee");
    const news = await client.news("stocks");
    expect(news.feed?.title).toBe("news");
    const search = await client.search("q=instagram&num=100");
    expect(search.results?.[0]?.title).toBe("Instagram");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/images/coffee",
      "/v1/news/stocks",
      "/v1/search/q%3Dinstagram%26num%3D100",
    ]);
  });

  test("serp posts a JSON body to /v1/serp/", async () => {
    const payload = { position: 1, query: "q=google+searc+api&num=100", searched_results: 100, website: "https://www.google.com" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.serp({ query: "q=google+searc+api&num=100", website: "https://www.google.com" });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/serp/");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      query: "q=google+searc+api&num=100",
      website: "https://www.google.com",
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "too_many_requests" } }, 429, { "Retry-After": "0" })
        : json({ status: false })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStatus()).resolves.toEqual({ status: false });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.news("x").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 422 validation errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: [{ loc: ["path", "query"] }] }, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.crawl("x")).rejects.toThrow("HTTP 422");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getStatus()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.images("x", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ status: true }));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.getStatus()).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /",
      "GET /v1/crawl/{query}",
      "GET /v1/images/{query}",
      "GET /v1/news/{query}",
      "GET /v1/search/{query}",
      "POST /v1/serp/",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_status handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_status");
    if (!tool) {
      throw new Error("get_status tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":true}");
  });

  test("crawl handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("crawl", { query: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("crawl", { query: "united states" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("news handler returns the feed payload as text", async () => {
    const { fetch } = mockFetch(() => json({ entries: [], feed: { title: "news" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("news", { query: "stocks" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"entries\":[],\"feed\":{\"title\":\"news\"}}");
  });

  test("search and serp_position handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/v1/search")
        ? json({ answer: null, results: [{ title: "Google" }], total: "10" })
        : json({ position: -1, query: "q=google&num=100", searched_results: 100, website: "https://example.com" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const search = await server.callTool("search", { query: "q=google&num=100" });
    expect(search.content[0]?.text).toBe("{\"answer\":null,\"results\":[{\"title\":\"Google\"}],\"total\":\"10\"}");
    const serp = await server.callTool("serp_position", { query: "q=google&num=100", website: "https://example.com" });
    expect(serp.content[0]?.text).toBe(
      "{\"position\":-1,\"query\":\"q=google&num=100\",\"searched_results\":100,\"website\":\"https://example.com\"}"
    );
    const missing = await server.callTool("serp_position", { query: "q=google" });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
