import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GiphyClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetGifByIdInput,
  MCP_TOOLS,
  SearchGifsInput,
  createGetGifByIdTool,
  createSearchGifsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE_GIF = {
  id: "YsTs5ltWtEhnq",
  bitly_url: "http://gph.is/1gsWDcL",
  embded_url: "http://giphy.com/embed/YsTs5ltWtEhnq",
  create_datetime: "2013-08-01 12:41:48",
  rating: "g",
  slug: "confused-flying-YsTs5ltWtEhnq",
  source_tld: "cheezburger.com",
  trending_datetime: "0000-00-00 00:00:00",
  type: "gif" as const,
  url: "http://giphy.com/gifs/confused-flying-YsTs5ltWtEhnq",
  username: "JoeCool4000",
  tags: ["confused"],
  featured_tags: ["flying"],
  images: {
    original: {
      url: "https://media1.giphy.com/media/cZ7rmKfFYOvYI/200.gif",
      width: "320",
      height: "200",
      size: "32381",
      frames: "15",
      mp4: "https://media1.giphy.com/media/cZ7rmKfFYOvYI/giphy.mp4",
      mp4_size: "25123",
      webp: "https://media1.giphy.com/media/cZ7rmKfFYOvYI/giphy.webp",
      webp_size: "12321",
    },
    downsized: { url: "https://media1.giphy.com/media/cZ7rmKfFYOvYI/200_d.gif" },
  },
  user: {
    avatar_url: "https://media1.giphy.com/avatars/election2016/XwYrZi5H87o6.gif",
    display_name: "JoeCool4000",
    profile_url: "https://giphy.com/cheezburger/",
    twitter: "@joecool4000",
    username: "joecool4000",
  },
};

const SAMPLE_LIST = {
  data: [SAMPLE_GIF],
  meta: { msg: "OK", status: 200, response_id: "57eea03c72381f86e05c35d2" },
  pagination: { count: 25, offset: 0, total_count: 250 },
};

const SAMPLE_SINGLE = {
  data: SAMPLE_GIF,
  meta: { msg: "OK", status: 200, response_id: "57eea03c72381f86e05c35d2" },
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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 10 Giphy operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /gifs",
        "GET /gifs/random",
        "GET /gifs/search",
        "GET /gifs/translate",
        "GET /gifs/trending",
        "GET /gifs/{gifId}",
        "GET /stickers/random",
        "GET /stickers/search",
        "GET /stickers/translate",
        "GET /stickers/trending",
      ].sort()
    );
  });

  test("MCP_TOOLS mirrors every SDK endpoint with a schema and handler", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(toolKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("search_gifs")?.path).toBe("/gifs/search");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("GiphyClient", () => {
  test("getGifsById sends the ids query and parses the collection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.getGifsById({ ids: "YsTs5ltWtEhnq,abc" });

    expect(result.data?.[0]?.id).toBe("YsTs5ltWtEhnq");
    expect(result.pagination?.total_count).toBe(250);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.giphy.com");
    expect(url.pathname).toBe("/v1/gifs");
    expect(url.searchParams.get("api_key")).toBe("secret-key");
    expect(url.searchParams.get("ids")).toBe("YsTs5ltWtEhnq,abc");
  });

  test("searchGifs forwards q, limit, offset, rating and lang", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });
    await client.searchGifs({ q: "confused flying", limit: 10, offset: 20, rating: "g", lang: "en" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/gifs/search");
    expect(url.searchParams.get("q")).toBe("confused flying");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("20");
    expect(url.searchParams.get("rating")).toBe("g");
    expect(url.searchParams.get("lang")).toBe("en");
  });

  test("getGifById interpolates and encodes the gifId path parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_SINGLE)]);
    const client = new GiphyClient({ fetch: mock.fetch, apiKey: "k", baseUrl: "https://example.test/v1" });
    const result = await client.getGifById({ gifId: 42 });

    expect(result.data?.images?.original?.frames).toBe("15");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/v1/gifs/42?");
  });

  test("trendingStickers uses the stickers path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });
    await client.trendingStickers({ limit: 5 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/stickers/trending");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_SINGLE),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });
    const result = await client.randomGif({ tag: "cats" });

    expect(result.data?.id).toBe("YsTs5ltWtEhnq");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse(SAMPLE_SINGLE),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.translateGif({ s: "excited" });

    expect(result.meta?.status).toBe(200);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.getGifById({ gifId: 7 })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.trendingGifs()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.trendingGifs()).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-positive gifId", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_SINGLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });

    await expect(client.getGifById({ gifId: 0 })).rejects.toThrow("gifId must be a positive integer");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in a configured header value", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({
      fetch: mock.fetch,
      apiKey: "k",
      headers: { "X-Trace": "safe\r\nX-Injected: 1" },
    });

    await expect(client.trendingGifs()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("search_gifs handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const tool = createSearchGifsTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({ q: "cats", limit: 3 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("cats");
    expect(url.searchParams.get("limit")).toBe("3");
  });

  test("get_gif_by_id handler reaches the templated path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_SINGLE)]);
    const tool = createGetGifByIdTool({ fetch: mock.fetch, apiKey: "k" });
    const result = await tool.handler({ gifId: 99 });

    expect(result.data?.username).toBe("JoeCool4000");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/gifs/99");
  });

  test("schemas reject empty required fields", () => {
    expect(SearchGifsInput.safeParse({ q: "" }).success).toBe(false);
    expect(GetGifByIdInput.safeParse({ gifId: -1 }).success).toBe(false);
  });

  test("schemas reject unknown properties", () => {
    expect(SearchGifsInput.safeParse({ q: "cats", unexpected: true }).success).toBe(false);
  });
});
