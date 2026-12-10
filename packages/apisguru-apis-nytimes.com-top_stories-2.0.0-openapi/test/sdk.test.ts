import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  SECTIONS,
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

const samplePayload = {
  results: [
    {
      section: "home",
      title: "A headline",
      abstract: "An abstract",
      url: "https://www.nytimes.com/2024/01/01/x.html",
      multimedia: [{ format: "superJumbo", height: 100, width: 200, url: "https://img" }],
      related_urls: [{ suggested_link_text: "More", url: "https://more" }],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /{section}.{format}"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("declares every section from the OpenAPI enum", () => {
    expect([...SECTIONS]).toEqual([
      "home",
      "opinion",
      "world",
      "national",
      "politics",
      "upshot",
      "nyregion",
      "business",
      "technology",
      "science",
      "health",
      "sports",
      "arts",
      "books",
      "movies",
      "theater",
      "sundayreview",
      "fashion",
      "tmagazine",
      "food",
      "travel",
      "magazine",
      "realestate",
      "automobiles",
      "obituaries",
      "insider",
    ]);
  });
});

describe("OrchidClient", () => {
  test("getTopStories defaults to home.json", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePayload));
    const client = new OrchidClient({ fetch });
    const result = await client.getTopStories();
    expect(result.results?.[0]?.title).toBe("A headline");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.nytimes.com/svc/topstories/v2/home.json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTopStories interpolates section and format path params", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePayload));
    const client = createClient({ fetch });
    await client.getTopStories({ section: "technology", format: "json" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/topstories/v2/technology.json");
  });

  test("getTopStories sends callback and api-key query params", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePayload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    await client.getTopStories({
      section: "world",
      format: "jsonp",
      callback: "worldTopStoriesCallback",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/topstories/v2/world.jsonp");
    expect(url.searchParams.get("callback")).toBe("worldTopStoriesCallback");
    expect(url.searchParams.get("api-key")).toBe("secret-key");
  });

  test("omits undefined query parameters and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePayload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getTopStories({ section: "books", callback: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/books.json");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(samplePayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTopStories()).resolves.toEqual(samplePayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ fault: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTopStories().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ fault: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ fault: "bad section" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTopStories({ section: "home" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTopStories()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTopStories({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/home.json")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(samplePayload));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getTopStories()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects path traversal in the section segment", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePayload));
    const client = new OrchidClient({ fetch });
    await client.getTopStories({ section: "../admin" as unknown as "home" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/topstories/v2/..%2Fadmin.json");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /{section}.{format}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ section: "not-a-section" }).success).toBe(false);
    }
  });

  test("get_top_stories handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_top_stories");
    if (!tool) {
      throw new Error("get_top_stories tool missing");
    }
    const result = await tool.handler({ section: "sports", format: "json" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.results[0].title).toBe("A headline");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/svc/topstories/v2/sports.json");
  });

  test("handler validates input and requires a callback for jsonp", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePayload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalidSection = await server.callTool("get_top_stories", { section: 5 });
    expect(invalidSection.isError).toBe(true);
    const missingCallback = await server.callTool("get_top_stories", { format: "jsonp" });
    expect(missingCallback.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_top_stories", {
      section: "arts",
      format: "jsonp",
      callback: "artsTopStoriesCallback",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/topstories/v2/arts.jsonp");
    expect(url.searchParams.get("callback")).toBe("artsTopStoriesCallback");
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ fault: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_top_stories", { section: "home" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
