import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ImagesSearchClient,
  SDK_ENDPOINTS,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /images/details",
      "GET /images/search",
      "GET /images/trending",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Images_Details",
      "Images_Search",
      "Images_Trending",
    ]);
  });
});

describe("ImagesSearchClient", () => {
  test("imagesSearch sends query filters and the subscription key header", async () => {
    const payload = { _type: "Images", value: [{ name: "dancer" }], nextOffset: 2 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ImagesSearchClient({ fetch, apiKey: "secret-key" });
    const result = await client.imagesSearch({
      q: "ballet",
      count: 2,
      offset: 0,
      aspect: "Wide",
      safeSearch: "Strict",
      mkt: "en-US",
      maxFileSize: 100,
    });
    expect(result).toEqual(payload as never);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/bing/v7.0/images/search");
    expect(url.searchParams.get("q")).toBe("ballet");
    expect(url.searchParams.get("count")).toBe("2");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("aspect")).toBe("Wide");
    expect(url.searchParams.get("safeSearch")).toBe("Strict");
    expect(url.searchParams.get("mkt")).toBe("en-US");
    expect(url.searchParams.get("maxFileSize")).toBe("100");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("imagesSearch omits undefined filters and forwards request headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.imagesSearch({
      q: "degas",
      count: undefined,
      userAgent: "orchid-test/1.0",
      clientId: "client-42",
      clientIp: "10.0.0.1",
      location: "lat:47.6;long:-122.3;re:22",
      acceptLanguage: "en-US",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["q"]);
    const headers = calls[0]?.headers;
    expect(headers?.get("User-Agent")).toBe("orchid-test/1.0");
    expect(headers?.get("X-MSEdge-ClientID")).toBe("client-42");
    expect(headers?.get("X-MSEdge-ClientIP")).toBe("10.0.0.1");
    expect(headers?.get("X-Search-Location")).toBe("lat:47.6;long:-122.3;re:22");
    expect(headers?.get("Accept-Language")).toBe("en-US");
    expect(headers?.get("Ocp-Apim-Subscription-Key")).toBeNull();
  });

  test("imagesDetails joins modules with commas and sends crop coordinates", async () => {
    const { fetch, calls } = mockFetch(() => json({ _type: "ImageInsights" }));
    const client = new ImagesSearchClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.imagesDetails({
      q: "the star",
      modules: ["Caption", "SimilarImages"],
      cal: 0.1,
      cat: 0.2,
      car: 0.3,
      cab: 0.4,
      ct: "Rectangular",
      insightsToken: "tok",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/images/details");
    expect(url.searchParams.get("modules")).toBe("Caption,SimilarImages");
    expect(url.searchParams.get("cal")).toBe("0.1");
    expect(url.searchParams.get("cat")).toBe("0.2");
    expect(url.searchParams.get("car")).toBe("0.3");
    expect(url.searchParams.get("cab")).toBe("0.4");
    expect(url.searchParams.get("ct")).toBe("Rectangular");
    expect(url.searchParams.get("insightsToken")).toBe("tok");
  });

  test("imagesTrending works without parameters", async () => {
    const payload = { _type: "TrendingImages", categories: [{ title: "Popular" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ImagesSearchClient({ fetch });
    await expect(client.imagesTrending()).resolves.toEqual(payload as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bing/v7.0/images/trending");
    expect(url.search).toBe("");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ImagesSearchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.imagesTrending()).resolves.toEqual({ value: [] } as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ImagesSearchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.imagesTrending().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "401", message: "bad key" }, 401));
    const client = new ImagesSearchClient({ fetch, maxRetries: 3 });
    await expect(client.imagesSearch({ q: "x" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ImagesSearchClient({ fetch, maxRetries: 0 });
    await expect(client.imagesTrending()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ImagesSearchClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.imagesTrending()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ImagesSearchClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.imagesTrending({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new ImagesSearchClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/images/search")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /images/details", "GET /images/search", "GET /images/trending"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("images_trending handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ categories: [] }));
    const tools = createMcpTools(new ImagesSearchClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "images_trending");
    if (!tool) {
      throw new Error("images_trending tool missing");
    }
    const result = await tool.handler({ mkt: "en-US" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"categories\":[]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("mkt")).toBe("en-US");
  });

  test("images_search handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new ImagesSearchClient({ fetch }));
    const invalid = await server.callTool("images_search", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("images_search", { q: "degas" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("images_details handler rejects out-of-range crop coordinates", async () => {
    const { fetch } = mockFetch(() => json({ _type: "ImageInsights" }));
    const server = createMcpServer(new ImagesSearchClient({ fetch }));
    const result = await server.callTool("images_details", { q: "x", cal: 1.5 });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ImagesSearchClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
