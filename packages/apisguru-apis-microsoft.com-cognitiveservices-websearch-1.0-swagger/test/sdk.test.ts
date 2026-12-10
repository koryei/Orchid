import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, WebSearchClient, createClient } from "../src/client.js";
import { MCP_TOOLS, WebSearchInput, createWebSearchTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const SAMPLE = {
  _type: "SearchResponse",
  queryContext: { originalQuery: "tom cruise" },
  webPages: {
    totalEstimatedMatches: 1380000,
    value: [
      { name: "Tom Cruise - Wikipedia", url: "https://en.wikipedia.org/wiki/Tom_Cruise", snippet: "American actor." },
    ],
  },
  images: { value: [{ name: "Tom Cruise", contentUrl: "https://example.test/tc.jpg" }] },
  relatedSearches: { value: [{ text: "tom cruise movies list" }] },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /search", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/search");
    expect(endpoint?.operationId).toBe("Web_Search");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/search");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("web_search")?.operationId).toBe("Web_Search");
  });
});

describe("WebSearchClient", () => {
  test("sends query parameters and the subscription key header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "secret-key" });
    const result = await client.webSearch({
      q: "tom cruise",
      count: 10,
      offset: 0,
      mkt: "en-US",
      safeSearch: "Strict",
      freshness: "Week",
      textDecorations: true,
      textFormat: "Html",
      responseFilter: ["WebPages", "Images"],
      promote: ["News"],
      answerCount: 2,
    });

    expect(result.webPages?.value[0]?.name).toBe("Tom Cruise - Wikipedia");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/bing/v7.0/search");
    expect(url.searchParams.get("q")).toBe("tom cruise");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("mkt")).toBe("en-US");
    expect(url.searchParams.get("safeSearch")).toBe("Strict");
    expect(url.searchParams.get("freshness")).toBe("Week");
    expect(url.searchParams.get("textDecorations")).toBe("true");
    expect(url.searchParams.get("textFormat")).toBe("Html");
    expect(url.searchParams.get("responseFilter")).toBe("WebPages,Images");
    expect(url.searchParams.get("promote")).toBe("News");
    expect(url.searchParams.get("answerCount")).toBe("2");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(call?.headers.get("X-BingApis-SDK")).toBe("true");
  });

  test("honours a custom base URL and optional request headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new WebSearchClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/bing/v7.0",
      subscriptionKey: "k",
    });
    await client.webSearch({
      q: "cruise",
      acceptLanguage: "en-US",
      clientId: "client-id-1",
      clientIp: "10.0.0.1",
      location: "lat:47.6;long:-122.3;re:100",
      userAgent: "orchid-sdk/0.1",
      pragma: "no-cache",
      accept: "application/ld+json",
    });

    const call = mock.calls[0];
    expect(call?.url).toStartWith("https://example.test/bing/v7.0/search?");
    expect(call?.headers.get("Accept-Language")).toBe("en-US");
    expect(call?.headers.get("X-MSEdge-ClientID")).toBe("client-id-1");
    expect(call?.headers.get("X-MSEdge-ClientIP")).toBe("10.0.0.1");
    expect(call?.headers.get("X-Search-Location")).toBe("lat:47.6;long:-122.3;re:100");
    expect(call?.headers.get("User-Agent")).toBe("orchid-sdk/0.1");
    expect(call?.headers.get("Pragma")).toBe("no-cache");
    expect(call?.headers.get("Accept")).toBe("application/ld+json");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: "RateLimitExceeded", message: "slow down" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1 });
    const result = await client.webSearch({ q: "tom cruise" });

    expect(result.queryContext?.originalQuery).toBe("tom cruise");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: "ServerError", message: "unavailable" }] }, 503),
      jsonResponse({ errors: [{ code: "ServerError", message: "unavailable" }] }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.webSearch({ q: "tom cruise" });

    expect(result.images?.value.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ code: "InvalidAuthorization", message: "denied" }] }, 401)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1 });

    await expect(client.webSearch({ q: "tom cruise" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k", baseDelayMs: 1 });

    await expect(client.webSearch({ q: "tom cruise" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing query before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "k" });

    await expect(client.webSearch({ q: "  " })).rejects.toThrow("q is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a missing subscription key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.webSearch({ q: "tom cruise" })).rejects.toThrow("subscriptionKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({
      fetch: mock.fetch,
      subscriptionKey: "k",
      headers: { "X-Injected": "value\r\nX-Evil: 1" },
    });

    await expect(client.webSearch({ q: "tom cruise" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP tool handlers", () => {
  test("web_search handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createWebSearchTool({ fetch: mock.fetch, subscriptionKey: "k" });
    const parsed = tool.inputSchema.safeParse({ q: "tom cruise", count: 5, safeSearch: "Moderate" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.webPages?.totalEstimatedMatches).toBe(1380000);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("tom cruise");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("safeSearch")).toBe("Moderate");
  });

  test("web_search schema rejects an empty query", () => {
    expect(WebSearchInput.safeParse({ q: "" }).success).toBe(false);
    expect(WebSearchInput.safeParse({}).success).toBe(false);
  });

  test("web_search schema rejects unknown properties and invalid enums", () => {
    expect(WebSearchInput.safeParse({ q: "x", unexpected: true }).success).toBe(false);
    expect(WebSearchInput.safeParse({ q: "x", safeSearch: "Everything" }).success).toBe(false);
    expect(WebSearchInput.safeParse({ q: "x", count: 100 }).success).toBe(false);
    expect(WebSearchInput.safeParse({ q: "x", responseFilter: ["Nope"] }).success).toBe(false);
  });
});
