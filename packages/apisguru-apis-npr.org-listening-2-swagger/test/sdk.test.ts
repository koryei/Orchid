import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RatingData,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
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

const emptyDoc = {
  version: "1.0",
  href: "https://listening.api.npr.org/v2/history",
  attributes: {},
  items: [],
  links: {},
  errors: [],
};

const rating: RatingData = {
  mediaId: "123:abcdef",
  origin: "REC",
  rating: "START",
  elapsed: 10,
  duration: 120,
  timestamp: "2024-01-01T00:00:00Z",
  channel: "npr",
  cohort: "A",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v2/aggregation/{aggId}/recommendations",
      "GET /v2/channels",
      "GET /v2/history",
      "GET /v2/organizations/{orgId}/categories/{category}/recommendations",
      "GET /v2/organizations/{orgId}/recommendations",
      "GET /v2/promo/recommendations",
      "POST /v2/ratings",
      "GET /v2/recommendations",
      "GET /v2/search/recommendations",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getChannels forwards exploreOnly and the bearer token", async () => {
    const payload = {
      version: "1.0",
      href: "https://listening.api.npr.org/v2/channels",
      attributes: { defaultChannel: "npr" },
      items: [],
      links: {},
      errors: [],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "abc" });
    const result = await client.getChannels({ exploreOnly: true });
    expect(result.attributes.defaultChannel).toBe("npr");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://listening.api.npr.org");
    expect(url.pathname).toBe("/v2/channels");
    expect(url.searchParams.get("exploreOnly")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and optional query params are omitted", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.getOrganizationCategory({ orgId: 42, category: "podcast" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/organizations/42/categories/podcast/recommendations");

    await client.getAggregationRecommendations({ aggId: 7, startNum: 0 });
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/v2/aggregation/7/recommendations");
    expect(second.searchParams.get("startNum")).toBe("0");
  });

  test("postRating serializes ratings and sends the advertising id header", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = new OrchidClient({ fetch });
    await client.postRating({ ratings: [rating], recommend: true, channel: "npr", advertisingId: "idfa-1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v2/ratings");
    expect(url.searchParams.get("recommend")).toBe("true");
    expect(url.searchParams.get("channel")).toBe("npr");
    expect(calls[0]?.headers.get("X-Advertising-ID")).toBe("idfa-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual([rating]);
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(emptyDoc)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getHistory()).resolves.toEqual(emptyDoc);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPromo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRecommendations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("deduplicates concurrent token refreshes", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json(emptyDoc));
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        refreshes += 1;
        await Promise.resolve();
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.getHistory(), client.getHistory(), client.getHistory()]);
    expect(refreshes).toBe(1);
  });

  test("rejects malformed JSON and non-http base URLs", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getHistory()).rejects.toThrow("Malformed JSON response");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/channels")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts in-flight requests through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getHistory({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_search_recommendations handler executes the SDK call", async () => {
    const payload = { attributes: { query: "news" }, items: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_search_recommendations");
    if (!tool) {
      throw new Error("get_search_recommendations tool missing");
    }
    const result = await tool.handler({ searchTerms: "news" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("searchTerms")).toBe("news");
  });

  test("post_rating validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("post_rating", { ratings: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("post_rating", { ratings: [rating] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
