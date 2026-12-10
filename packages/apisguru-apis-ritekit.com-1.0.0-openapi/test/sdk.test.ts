import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RiteKitClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
  test("covers all 13 RiteKit operations", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/emoji/auto-emojify",
      "GET /v1/emoji/suggestions",
      "GET /v1/images/animate",
      "GET /v1/images/logo",
      "GET /v1/images/quote",
      "GET /v1/link/cta",
      "GET /v1/link/short-link",
      "GET /v1/search/trending",
      "GET /v1/stats/auto-hashtag",
      "GET /v1/stats/hashtag-suggestions",
      "GET /v1/stats/history/{hashtag}",
      "GET /v1/stats/multiple-hashtags",
      "GET /v2/instagram/hashtags-cleaner",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(
      true
    );
  });
});

describe("RiteKitClient", () => {
  test("autoEmojify sends the text query parameter and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: 200, message: "OK", result: true, text: "hello 🤖" })
    );
    const client = new RiteKitClient({ fetch });
    const result = await client.autoEmojify("hello robot");
    expect(result.text).toBe("hello 🤖");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe("/v1/emoji/auto-emojify");
    expect(calls[0]?.url.searchParams.get("text")).toBe("hello robot");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("clientId is appended to every request but never overrides an explicit value", async () => {
    const { fetch, calls } = mockFetch(() => json({ list: [], result: true }));
    const client = createClient({ fetch, clientId: "abc123" });
    await client.listCtas();
    await client.buildUrl("/v1/link/cta", {}, { client_id: "explicit" });
    expect(calls[0]?.url.searchParams.get("client_id")).toBe("abc123");
    expect(client.buildUrl("/v1/link/cta", {}, { client_id: "explicit" }).searchParams.get("client_id")).toBe(
      "explicit"
    );
  });

  test("trendingHashtags maps booleans to 1/0 flags and omits undefined ones", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 200, result: true, tags: [] }));
    const client = new RiteKitClient({ fetch });
    await client.trendingHashtags({ green: true });
    await client.trendingHashtags({ green: false, latin: true });
    expect(calls[0]?.url.searchParams.get("green")).toBe("1");
    expect(calls[0]?.url.searchParams.has("latin")).toBe(false);
    expect(calls[1]?.url.searchParams.get("green")).toBe("0");
    expect(calls[1]?.url.searchParams.get("latin")).toBe("1");
  });

  test("hashtagHistory encodes the path parameter and hashtagStats joins tags", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/history/job")
        ? json({ code: 200, result: true, hashtag: "job", color: ["Unused"], data: [] })
        : json({ code: 200, result: true, hashtags: ["jobs", "hello"], color: [], stats: [] })
    );
    const client = new RiteKitClient({ fetch, baseUrl: "https://example.test/api/" });
    const history = await client.hashtagHistory("job");
    expect(history.hashtag).toBe("job");
    const stats = await client.hashtagStats(["jobs", "hello"]);
    expect(stats.hashtags).toEqual(["jobs", "hello"]);
    expect(calls[0]?.url.pathname).toBe("/api/v1/stats/history/job");
    expect(calls[1]?.url.searchParams.get("tags")).toBe("jobs,hello");
  });

  test("textToImage forwards all quote style parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: true, url: "https://media.test/q.jpeg" }));
    const client = new RiteKitClient({ fetch });
    const result = await client.textToImage({
      quote: "If you love life",
      author: "Bruce Lee",
      fontSize: 60,
      quoteFont: "Lora",
      quoteFontColor: "#4f4f4f",
      authorFont: "Lato Black",
      authorFontColor: "#e5e5e5",
      enableHighlight: 1,
      highlightColor: "#f0ea66",
      bgType: "gradient",
      backgroundColor: "#000000",
      gradientType: "linear",
      gradientColor1: "#1ee691",
      gradientColor2: "#1ddad6",
      brandLogo: "https://cdn.test/logo.png",
      animation: "glint",
    });
    expect(result.url).toBe("https://media.test/q.jpeg");
    const params = calls[0]?.url.searchParams;
    expect(params?.get("quote")).toBe("If you love life");
    expect(params?.get("fontSize")).toBe("60");
    expect(params?.get("bgType")).toBe("gradient");
    expect(params?.has("showQuoteMark")).toBe(false);
  });

  test("companyLogo returns the raw binary payload", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "Content-Type": "image/png" } })
    );
    const client = new RiteKitClient({ fetch });
    const logo = await client.companyLogo("google.com");
    expect(logo.contentType).toBe("image/png");
    expect(Array.from(logo.bytes)).toEqual([137, 80, 78, 71]);
    expect(calls[0]?.url.searchParams.get("domain")).toBe("google.com");
    expect(calls[0]?.headers.get("Accept")).toBe("image/png");
  });

  test("rejects path traversal, empty segments and missing path parameters", async () => {
    const client = new RiteKitClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.hashtagHistory("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.hashtagHistory("a/b")).rejects.toThrow("Unsafe path parameter");
    await expect(client.hashtagHistory("")).rejects.toThrow("Empty path parameter");
    expect(() => client.buildUrl("/v1/stats/history/{hashtag}")).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new RiteKitClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/link/cta")).toThrow(
      "Unsupported protocol"
    );
    const client = new RiteKitClient({ baseUrl: "https://example.test/v1" });
    expect(client.buildUrl("/v1/link/cta").toString()).toBe("https://example.test/v1/v1/link/cta");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ list: [], result: true })
    );
    const client = new RiteKitClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCtas()).resolves.toEqual({ list: [], result: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new RiteKitClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.emojiSuggestions("hi").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new RiteKitClient({ fetch, maxRetries: 3 });
    await expect(client.listCtas()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed and empty JSON bodies", async () => {
    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new RiteKitClient({ fetch: broken.fetch }).listCtas()).rejects.toThrow(
      "Malformed JSON response"
    );
    const empty = mockFetch(() => new Response("", { status: 200 }));
    await expect(new RiteKitClient({ fetch: empty.fetch }).listCtas()).rejects.toThrow(
      "Empty response body"
    );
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
    const client = new RiteKitClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.listCtas({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new RiteKitClient({
      fetch: mockFetch(() => json({ list: [], result: true })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listCtas()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("hashtag_stats handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: 200, result: true, hashtags: ["jobs"], color: [], stats: [] })
    );
    const tools = createMcpTools(new RiteKitClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hashtag_stats");
    if (!tool) {
      throw new Error("hashtag_stats tool missing");
    }
    const result = await tool.handler({ tags: ["jobs"] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      "{\"code\":200,\"result\":true,\"hashtags\":[\"jobs\"],\"color\":[],\"stats\":[]}"
    );
    expect(calls[0]?.url.searchParams.get("tags")).toBe("jobs");
  });

  test("hashtag_history validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new RiteKitClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("hashtag_history", { hashtag: "#job" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("hashtag_history", { hashtag: "../secret" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("hashtag_history", { hashtag: "job" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new RiteKitClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-ritekit.com-1.0.0-openapi");
  });
});
