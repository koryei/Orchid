import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { BizTocClient, BizTocApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import type { NewsFeed } from "../src/types";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; token?: string } = {}
): BizTocClient {
  return new BizTocClient({
    baseUrl: "https://ai.biztoc.com",
    token: extra.token,
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const sampleFeed: NewsFeed = {
  query: "apple",
  articles: [{ id: "a-1", title: "Apple earnings beat", body: "Apple reported record revenue.", source: "BizToc" }],
};

describe("BizTocClient", () => {
  test("getNews issues a GET on /ai/news and returns the parsed feed", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, sampleFeed));
    const client = makeClient(fetch);
    const feed = await client.getNews({ query: "apple" });
    expect(feed).toEqual(sampleFeed);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://ai.biztoc.com/ai/news?query=apple");
  });

  test("getNews omits the query parameter when no filter is supplied", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { articles: [] }));
    const client = makeClient(fetch);
    const feed = await client.getNews();
    expect(feed).toEqual({ articles: [] });
    expect(calls[0]?.url).toBe("https://ai.biztoc.com/ai/news");
  });

  test("getNews url-encodes query strings containing spaces and symbols", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.getNews({ query: "s&p 500" });
    expect(calls[0]?.url).toBe("https://ai.biztoc.com/ai/news?query=s%26p+500");
  });

  test("sends the bearer token when one is configured", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { token: "secret-token" });
    await client.getNews({ query: "markets" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new BizTocClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getNews();
    await client.getNews();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, sampleFeed)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const feed = await client.getNews({ query: "apple" });
    expect(feed).toEqual(sampleFeed);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "1" }) : jsonResponse(200, {})
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.getNews();
    expect(calls).toHaveLength(2);
  });

  test("surfaces a BizTocApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "No news found", statusCode: 404 }));
    const client = makeClient(fetch);
    const err = await client.getNews({ query: "nothing" }).catch((failure: unknown) => failure);
    expect(err instanceof BizTocApiError).toBe(true);
    const apiError = err as BizTocApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("No news found");
  });

  test("returns raw text when the response body is not JSON", async () => {
    const { fetch } = mockTransport(() => new Response("plain text feed", { status: 200 }));
    const client = makeClient(fetch);
    const feed = await client.getNews();
    expect(feed as unknown).toBe("plain text feed");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const fetchImpl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new BizTocClient({ fetch: fetchImpl as typeof globalThis.fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getNews()).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("appends query strings and skips undefined values", () => {
    const url = buildUrl("https://ai.biztoc.com", "/ai/news", undefined, { query: "apple", limit: 10, cursor: undefined });
    expect(url).toBe("https://ai.biztoc.com/ai/news?query=apple&limit=10");
  });

  test("encodes path parameters", () => {
    const url = buildUrl("https://ai.biztoc.com/v1", "/topics/{topic}/news", { topic: "stock market" });
    expect(url).toBe("https://ai.biztoc.com/v1/topics/stock%20market/news");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://ai.biztoc.com", "/topics/{topic}", { topic: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/ai/news")).toThrow();
  });

  test("rejects header injection through query values", () => {
    const url = buildUrl("https://ai.biztoc.com", "/ai/news", undefined, { query: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_news handler reaches the SDK client with the query filter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, sampleFeed));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_news", { query: "apple" }, client);
    expect(result).toEqual(sampleFeed);
    expect(calls[0]?.url).toBe("https://ai.biztoc.com/ai/news?query=apple");
  });

  test("get_news handler accepts an empty argument object", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { articles: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_news", {}, client);
    expect(result).toEqual({ articles: [] });
    expect(calls[0]?.url).toBe("https://ai.biztoc.com/ai/news");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_news");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ query: "apple", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ query: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ query: 42 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ query: "apple" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({}).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-biztoc.com-v1-openapi", "test"))).toBe(true);
  });
});
