import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ZenoFmClient,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: unknown;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://sandbox.zeno.test";

describe("SDK endpoint manifest", () => {
  test("declares 18 unique operations with operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(18);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(18);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(keys.has("POST /api/v2/podcasts/search")).toBe(true);
    expect(keys.has("DELETE /api/v2/podcasts/{podcastKey}/episodes/{episodeKey}")).toBe(true);
  });
});

describe("ZenoFmClient", () => {
  test("lists podcast categories and parses the JSON array", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([{ id: "1", text: "Arts" }]) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const categories = await client.getPodcastCategories();
    expect(categories.length).toBe(1);
    expect(categories[0]?.text).toBe("Arts");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/podcasts/categories");
  });

  test("searches podcasts with a JSON body", async () => {
    const hit = { title: "Show", categories: [], description: "", language: "en", summary: "" };
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ hits: [hit], total: 1 }) }]);
    const client = new ZenoFmClient({ baseUrl: BASE, fetch });
    const results = await client.searchPodcasts({
      query: "jazz",
      page: 2,
      filters: { country: ["US"], podcastType: "shows" },
    });
    expect(results.total).toBe(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      query: "jazz",
      page: 2,
      filters: { country: ["US"], podcastType: "shows" },
    });
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ key: "a b" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.getPodcast("a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/podcasts/a%20b");
    expect(() => buildUrl(BASE, "/api/v2/podcasts/{podcastKey}", { podcastKey: "../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/api/v2/podcasts/{podcastKey}", {})).toThrow();
  });

  test("passes episode limit/offset query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ items: [], total: 0 }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const list = await client.getPodcastEpisodes("pk", { limit: 25, offset: 50 });
    expect(list.total).toBe(0);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/podcasts/pk/episodes");
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.get("offset")).toBe("50");
  });

  test("creates a podcast as multipart form data", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ key: "pk", title: "T" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const created = await client.createPodcast({
      file_logo: new Blob(["logo"], { type: "image/png" }),
      podcast: { title: "T", language: "en" },
    });
    expect(created.key).toBe("pk");
    expect(calls[0]?.method).toBe("POST");
    const form = calls[0]?.body;
    expect(form instanceof FormData).toBe(true);
    const names: string[] = [];
    for (const entry of (form as FormData).entries()) names.push(entry[0]);
    expect(names).toEqual(["file_logo", "podcast"]);
    expect(calls[0]?.headers.get("content-type")).toBeNull();
  });

  test("retries a 503 response and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "unavailable" },
      { body: JSON.stringify([{ iso: "US", name: "United States" }]) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const countries = await client.getStationCountries();
    expect(countries).toEqual([{ iso: "US", name: "United States" }]);
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on 429 before giving up", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "slow down" },
      { body: JSON.stringify({ items: [], total: 0 }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const stations = await client.getPartnerAggregatorStations({ page: 1, hitsPerPage: 5 });
    expect(stations.total).toBe(0);
    expect(calls.length).toBe(2);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("hitsPerPage")).toBe("5");
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ message: "not found" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.getPodcast("missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends the api key header and rejects CRLF injection", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([{ name: "en" }]) }]);
    const client = createClient({ baseUrl: BASE, fetch, apiKey: "secret-key" });
    await client.getPodcastLanguages();
    expect(calls[0]?.headers.get("x-zeno-api-key")).toBe("secret-key");
    expect(() => createClient({ apiKey: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getStationGenres()).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ key: "chat", title: "Chat" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("zeno_getPodcast", { podcastKey: "chat" }, context);
    expect(result).toEqual({ key: "chat", title: "Chat" });
    expect(calls[0]?.url.endsWith("/api/v2/podcasts/chat")).toBe(true);
  });

  test("searches stations through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ hits: [{ key: "s1" }], total: 1 }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool(
      "zeno_searchStations",
      { query: "lofi", hitsPerPage: 3, filters: { genre: ["Jazz"] } },
      context
    );
    expect(result).toEqual({ hits: [{ key: "s1" }], total: 1 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.endsWith("/api/v2/stations/search")).toBe(true);
    expect(JSON.parse(String(calls[0]?.body)).filters.genre).toEqual(["Jazz"]);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("zeno_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("zeno_getPodcast", { podcastKey: "" }, context)).rejects.toThrow();
    await expect(callTool("zeno_getStationGenres", { extra: 1 }, context)).rejects.toThrow();
    await expect(callTool("zeno_searchPodcasts", { hitsPerPage: 5000 }, context)).rejects.toThrow();
  });
});
