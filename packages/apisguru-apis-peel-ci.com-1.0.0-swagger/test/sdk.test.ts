import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  PeelTuneinClient,
  createClient,
  type JsonValue,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  findTool,
  healthInput,
  relatedHashtagsInput,
  statusesInput,
  trendingShowsInput,
  tuneinLinksInput,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
}

const RELATED: JsonValue = { hashtags: ["#thevoice", "#nbc"] };
const TRENDING: JsonValue = { shows: [{ showID: "1", hashtag: "#thevoice" }] };
const LINKS: JsonValue = { links: ["http://tunein.com/radio/x"] };
const HEALTH: JsonValue = { uptime: 3600 };
const STATUSES: JsonValue = { statuses: [{ id: "1", text: "hello" }] };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      accept: headers.get("Accept"),
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all five OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /hashtag/related",
      "GET /hashtag/trendingShows",
      "GET /hashtag/tuneinlinks",
      "GET /health",
      "GET /status/{showID}",
    ]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers the same operations with strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(5);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("peel_statuses")?.path).toBe("/status/{showID}");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("PeelTuneinClient", () => {
  test("getRelatedHashtags sends showID and timeWindow as query parameters", async () => {
    const mock = makeFetch([jsonResponse(RELATED)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getRelatedHashtags({ showID: "show-1", timeWindow: "7200" });

    expect(result).toEqual(RELATED);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/hashtag/related");
    expect(url.searchParams.get("showID")).toBe("show-1");
    expect(url.searchParams.get("timeWindow")).toBe("7200");
  });

  test("getTrendingShows omits undefined parameters and uses the documented base URL", async () => {
    const mock = makeFetch([jsonResponse(TRENDING)]);
    const client = new PeelTuneinClient({ fetch: mock.fetch });
    const result = await client.getTrendingShows({ limit: "20" });

    expect(result).toEqual(TRENDING);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("http://hashtag.peel-ci.com");
    expect(url.pathname).toBe("/hashtag/trendingShows");
    expect([...url.searchParams.keys()]).toEqual(["limit"]);
    expect(DEFAULT_BASE_URL).toBe("http://hashtag.peel-ci.com");
  });

  test("getTuneinLinks sends tweet, hashtags and showID", async () => {
    const mock = makeFetch([jsonResponse(LINKS)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getTuneinLinks({ tweet: "watching #thevoice", hashtags: "#thevoice,@nbc", showID: "s1" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/hashtag/tuneinlinks");
    expect(url.searchParams.get("tweet")).toBe("watching #thevoice");
    expect(url.searchParams.get("hashtags")).toBe("#thevoice,@nbc");
    expect(url.searchParams.get("showID")).toBe("s1");
  });

  test("getHealth issues a bare GET and getStatuses encodes the path segment", async () => {
    const mock = makeFetch([jsonResponse(HEALTH), jsonResponse(STATUSES)]);
    const client = createClient({ fetch: mock.fetch });
    expect(await client.getHealth()).toEqual(HEALTH);
    expect(await client.getStatuses({ showID: "show 1/2" })).toEqual(STATUSES);

    const healthUrl = new URL(mock.calls[0]?.url ?? "");
    expect(healthUrl.pathname).toBe("/health");
    expect([...healthUrl.searchParams.keys()]).toEqual([]);
    const statusUrl = new URL(mock.calls[1]?.url ?? "");
    expect(statusUrl.pathname).toBe("/status/show%201%2F2");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(RELATED),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    expect(await client.getRelatedHashtags({ showID: "s1" })).toEqual(RELATED);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and 502 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "bad gateway" }, 502),
      jsonResponse(HEALTH),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    expect(await client.getHealth()).toEqual(HEALTH);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    await expect(client.getStatuses({ showID: "nope" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    await expect(client.getHealth()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(HEALTH)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });
    await expect(client.getHealth()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(HEALTH)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getHealth()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  const argsByTool: Record<string, unknown> = {
    peel_related_hashtags: { showID: "s1" },
    peel_trending_shows: { limit: "5" },
    peel_tunein_links: { hashtags: "#thevoice" },
    peel_health: {},
    peel_statuses: { showID: "s1" },
  };

  test("every tool handler validates input and calls the matching SDK method", async () => {
    const mock = makeFetch([
      jsonResponse(RELATED),
      jsonResponse(TRENDING),
      jsonResponse(LINKS),
      jsonResponse(HEALTH),
      jsonResponse(STATUSES),
    ]);
    const server = createMcpServer({ fetch: mock.fetch });

    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, argsByTool[tool.name]);
      expect(result).toBeDefined();
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    const calledPaths = mock.calls.map((call) => new URL(call.url).pathname).sort();
    expect(calledPaths).toEqual(
      ["/hashtag/related", "/hashtag/trendingShows", "/hashtag/tuneinlinks", "/health", "/status/s1"].sort()
    );
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(RELATED)]);
    const tools = createTools(new PeelTuneinClient({ fetch: mock.fetch }));
    const related = tools.find((tool) => tool.name === "peel_related_hashtags");
    expect(related).toBeDefined();
    await expect(related?.handler({})).rejects.toThrow();
    await expect(related?.handler({ showID: "s1", unexpected: true })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(HEALTH)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("schemas enforce required parameters and documented formats", () => {
    expect(relatedHashtagsInput.safeParse({}).success).toBe(false);
    expect(relatedHashtagsInput.safeParse({ showID: "s1", timeWindow: "two hours" }).success).toBe(false);
    expect(relatedHashtagsInput.safeParse({ showID: "s1", timeWindow: "7200" }).success).toBe(true);
    expect(trendingShowsInput.safeParse({ limit: "abc" }).success).toBe(false);
    expect(trendingShowsInput.safeParse({ limit: "10", timeWindow: "60" }).success).toBe(true);
    expect(statusesInput.safeParse({}).success).toBe(false);
    expect(statusesInput.safeParse({ showID: "s1" }).success).toBe(true);
    expect(healthInput.safeParse({}).success).toBe(true);
    expect(healthInput.safeParse({ extra: 1 }).success).toBe(false);
  });

  test("tuneinlinks schema requires at least one selector", () => {
    expect(tuneinLinksInput.safeParse({}).success).toBe(false);
    expect(tuneinLinksInput.safeParse({ tweet: "hi" }).success).toBe(true);
    expect(tuneinLinksInput.safeParse({ hashtags: "#a" }).success).toBe(true);
    expect(tuneinLinksInput.safeParse({ showID: "s1" }).success).toBe(true);
    expect(tuneinLinksInput.safeParse({ tweet: "" }).success).toBe(false);
  });
});
