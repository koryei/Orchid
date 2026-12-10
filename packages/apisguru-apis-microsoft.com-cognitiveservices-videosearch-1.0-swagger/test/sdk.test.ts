import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VideoSearchClient,
  createClient,
  type FetchLike,
} from "../src/client";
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

const searchPayload = {
  _type: "Videos",
  totalEstimatedMatches: 1000,
  nextOffset: 39,
  value: [{ name: "Cars", videoId: "ABC123", viewCount: 10 }],
  webSearchUrl: "https://www.bing.com/videos/search?q=cars",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /videos/details",
      "GET /videos/search",
      "GET /videos/trending",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Videos_Details",
      "Videos_Search",
      "Videos_Trending",
    ]);
  });
});

describe("VideoSearchClient", () => {
  test("searchVideos encodes query parameters and subscription key", async () => {
    const { fetch, calls } = mockFetch(() => json(searchPayload));
    const client = new VideoSearchClient({ fetch, apiKey: "secret-key" });
    const result = await client.searchVideos({
      q: "cars",
      count: 20,
      offset: 0,
      freshness: "Week",
      safeSearch: "Strict",
      textDecorations: true,
    });

    expect(result.totalEstimatedMatches).toBe(1000);
    expect(result.value[0]?.videoId).toBe("ABC123");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/bing/v7.0/videos/search");
    expect(url.searchParams.get("q")).toBe("cars");
    expect(url.searchParams.get("count")).toBe("20");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("freshness")).toBe("Week");
    expect(url.searchParams.get("safeSearch")).toBe("Strict");
    expect(url.searchParams.get("textDecorations")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getVideoDetails joins modules as a comma-delimited list", async () => {
    const { fetch, calls } = mockFetch(() => json({ _type: "VideoDetails", relatedVideos: { value: [] } }));
    const client = createClient({ fetch });
    const details = await client.getVideoDetails({
      q: "cars",
      id: "ABC123",
      modules: ["RelatedVideos", "VideoResult"],
    });

    expect(details.relatedVideos?.value).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bing/v7.0/videos/details");
    expect(url.searchParams.get("modules")).toBe("RelatedVideos,VideoResult");
    expect(url.searchParams.get("id")).toBe("ABC123");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
  });

  test("getTrendingVideos sends headers and market options", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ _type: "TrendingVideos", bannerTiles: [], categories: [{ title: "Music videos" }] })
    );
    const client = new VideoSearchClient({ fetch, baseUrl: "https://example.test/api" });
    const trending = await client.getTrendingVideos(
      { mkt: "en-US", safeSearch: "Moderate" },
      {
        headers: {
          clientId: "client-1",
          clientIp: "10.0.0.1",
          location: "lat:47.6;long:-122.3;re:22",
          acceptLanguage: "en-US",
          userAgent: "orchid-test",
        },
      }
    );

    expect(trending.categories?.[0]?.title).toBe("Music videos");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/videos/trending");
    expect(url.searchParams.get("mkt")).toBe("en-US");
    const headers = calls[0]?.headers;
    expect(headers?.get("X-MSEdge-ClientID")).toBe("client-1");
    expect(headers?.get("X-MSEdge-ClientIP")).toBe("10.0.0.1");
    expect(headers?.get("X-Search-Location")).toBe("lat:47.6;long:-122.3;re:22");
    expect(headers?.get("Accept-Language")).toBe("en-US");
    expect(headers?.get("User-Agent")).toBe("orchid-test");
    expect(headers?.get("X-BingApis-SDK")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(searchPayload)
    );
    const client = new VideoSearchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchVideos({ q: "cars" })).resolves.toMatchObject({ _type: "Videos" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "ServerError" }] }, 503));
    const client = new VideoSearchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTrendingVideos().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: "ServerError" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "InvalidRequest" }] }, 401));
    const client = new VideoSearchClient({ fetch, maxRetries: 3 });
    await expect(client.getVideoDetails({ q: "cars" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new VideoSearchClient({ fetch, maxRetries: 0 });
    await expect(client.searchVideos({ q: "cars" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => json(searchPayload));
    const injected = new VideoSearchClient({
      fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.searchVideos({ q: "cars" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => new VideoSearchClient({ baseUrl: "ftp://example.test" }).buildUrl("/videos/search")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new VideoSearchClient({ baseUrl: "https://example.test/bing/v7.0" })
        .buildUrl("/videos/search", { q: "a b", count: 5 })
        .toString()
    ).toBe("https://example.test/bing/v7.0/videos/search?q=a+b&count=5");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new VideoSearchClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.searchVideos({ q: "cars" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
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

  test("search_videos handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(searchPayload));
    const tools = createMcpTools(new VideoSearchClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_videos");
    if (!tool) {
      throw new Error("search_videos tool missing");
    }
    const result = await tool.handler({ q: "cars", count: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").nextOffset).toBe(39);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("count")).toBe("5");
  });

  test("get_video_details validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "InvalidAuthorization" }] }, 401));
    const server = createMcpServer(new VideoSearchClient({ fetch, maxRetries: 0 }));

    const invalid = await server.callTool("get_video_details", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const badModule = await server.callTool("get_video_details", { q: "cars", modules: ["Nope"] });
    expect(badModule.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("get_video_details", { q: "cars", id: "ABC123" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("get_trending_videos forwards header options and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ _type: "TrendingVideos", bannerTiles: [], categories: [] })
    );
    const server = createMcpServer(new VideoSearchClient({ fetch }));
    const result = await server.callTool("get_trending_videos", {
      mkt: "en-US",
      clientId: "abc",
      bingApisSdk: "true",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("X-MSEdge-ClientID")).toBe("abc");
    expect(calls[0]?.headers.get("X-BingApis-SDK")).toBe("true");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "apisguru-apis-microsoft.com-cognitiveservices-videosearch-1.0-swagger"
    );
  });
});
