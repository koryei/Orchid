import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GetFeedVersionsResponse,
  type GetFeedsResponse,
  type GetLatestFeedVersionResponse,
  type GetLocationsResponse,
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

const API_KEY = "test-key";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(4);
    expect(keys).toContain("GET /getFeedVersions");
    expect(keys).toContain("GET /getFeeds");
    expect(keys).toContain("GET /getLatestFeedVersion");
    expect(keys).toContain("GET /getLocations");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("buildUrl joins the server base with the endpoint path and query", () => {
    const client = createClient();
    const url = client.buildUrl("/getFeeds", { limit: 5, type: "gtfs", empty: undefined });
    expect(url.toString()).toBe("https://api.transitfeeds.com/v1/getFeeds?limit=5&type=gtfs");
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/getFeeds")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("OrchidClient", () => {
  test("getFeeds forwards the API key and every query parameter", async () => {
    const payload: GetFeedsResponse = {
      status: "OK",
      ts: 1,
      results: { feeds: [], total: 0 },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: API_KEY });
    await expect(
      client.getFeeds({ location: 12, descendants: 0, page: 2, limit: 25, type: "gtfs" })
    ).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/getFeeds");
    expect(url.searchParams.get("key")).toBe(API_KEY);
    expect(url.searchParams.get("location")).toBe("12");
    expect(url.searchParams.get("descendants")).toBe("0");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.get("type")).toBe("gtfs");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getFeedVersions forwards feed, page, limit, err and warn", async () => {
    const payload: GetFeedVersionsResponse = {
      status: "OK",
      results: { feeds: [], page: 1, numPages: 0 },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: API_KEY });
    await client.getFeedVersions({ feed: "1/2", page: 3, limit: 4, err: 0, warn: 1 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/getFeedVersions");
    expect(url.searchParams.get("feed")).toBe("1/2");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.get("limit")).toBe("4");
    expect(url.searchParams.get("err")).toBe("0");
    expect(url.searchParams.get("warn")).toBe("1");
  });

  test("getLocations returns the location tree and requires an API key", async () => {
    const locations: GetLocationsResponse = {
      status: "OK",
      results: { locations: [{ id: 1, pid: 0, t: "Earth", n: "Earth", lat: 0, lng: 0 }] },
    };
    const { fetch, calls } = mockFetch(() => json(locations));
    const client = new OrchidClient({ fetch, apiKey: API_KEY });
    await expect(client.getLocations()).resolves.toEqual(locations);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/getLocations");
    const noKey = new OrchidClient({ fetch });
    await expect(noKey.getLocations()).rejects.toThrow("Missing API key");
  });

  test("getLatestFeedVersionUrl resolves the redirect download URL", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(null, {
          status: 302,
          headers: { Location: "https://transitfeeds.com/gtfs/1/latest.zip" },
        })
    );
    const client = new OrchidClient({ fetch, apiKey: API_KEY });
    await expect(client.getLatestFeedVersionUrl({ feed: "1/2" })).resolves.toBe(
      "https://transitfeeds.com/gtfs/1/latest.zip"
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("feed")).toBe("1/2");
    expect(url.searchParams.get("key")).toBe(API_KEY);
  });

  test("getLatestFeedVersion decodes the JSON error envelope", async () => {
    const payload: GetLatestFeedVersionResponse = {
      status: "MISSINGINPUT",
      msg: "feed is required",
      ts: 5,
    };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: API_KEY });
    await expect(client.getLatestFeedVersion({ feed: "1/2" })).resolves.toEqual(payload);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ status: "INVALIDINPUT" }, 429, { "Retry-After": "0" })
        : json({ status: "OK" })
    );
    const client = new OrchidClient({ fetch, apiKey: API_KEY, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFeeds()).resolves.toEqual({ status: "OK" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "INVALIDMETHOD" }, 404));
    const client = new OrchidClient({ fetch, apiKey: API_KEY, maxRetries: 3 });
    const error = await client.getLocations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ status: "INVALIDMETHOD" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, apiKey: API_KEY, maxRetries: 0 });
    await expect(client.getFeeds()).rejects.toThrow("Malformed JSON response");
    const injected = new OrchidClient({
      fetch,
      apiKey: API_KEY,
      headers: { "X-Bad": "a\r\nb" },
      maxRetries: 0,
    });
    await expect(injected.getFeeds()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({
      fetch: fetchImpl,
      apiKey: API_KEY,
      maxRetries: 0,
    });
    await expect(client.getFeeds({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(4);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(4);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique and every operationId is represented", () => {
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(4);
    const ids = MCP_TOOLS.map((t) => t.operationId);
    expect(ids).toContain("getFeedVersions");
    expect(ids).toContain("getFeeds");
    expect(ids).toContain("getLatestFeedVersion");
    expect(ids).toContain("getLocations");
  });

  test("get_feeds handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK", results: { total: 1 } }));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: API_KEY }));
    const tool = tools.find((entry) => entry.name === "get_feeds");
    if (!tool) {
      throw new Error("get_feeds tool missing");
    }
    const result = await tool.handler({ location: 4, limit: 2, type: "gtfsrealtime" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"OK","results":{"total":1}}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/getFeeds");
    expect(url.searchParams.get("location")).toBe("4");
    expect(url.searchParams.get("limit")).toBe("2");
    expect(url.searchParams.get("type")).toBe("gtfsrealtime");
  });

  test("get_latest_feed_version validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ status: "OTHER" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: API_KEY, maxRetries: 0 }));
    const invalid = await server.callTool("get_latest_feed_version", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_latest_feed_version", { feed: "1/2" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ status: "OK" })).fetch, apiKey: API_KEY })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
    expect(server.name).toBe("apisguru-apis-transitfeeds.com-1.0.0-swagger");
    expect(server.version).toBe("1.0.0");
  });
});
