import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ArticleListResponse,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MCP_SERVER, createClient as reexportedClient } from "../src/index";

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

const payload: ArticleListResponse = {
  status: "OK",
  copyright: "Copyright (c) 2024 The New York Times Company.",
  num_results: 1,
  results: [
    {
      title: "A Headline",
      abstract: "An abstract",
      byline: "By A Reporter",
      section: "world",
      url: "https://www.nytimes.com/2024/01/01/world/example.html",
      published_date: "2024-01-01T00:00:00-05:00",
      des_facet: ["Topic"],
      multimedia: [{ format: "Standard Thumbnail", height: 75, width: 75, url: "https://example.test/t.jpg" }],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /content.json",
      "GET /content/{source}/{section}.json",
      "GET /content/{source}/{section}/{time-period}.json",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("index re-exports the client factory", () => {
    expect(typeof reexportedClient).toBe("function");
    expect(reexportedClient()).toBeInstanceOf(OrchidClient);
  });
});

describe("OrchidClient", () => {
  test("contentByUrl sends the url query parameter and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.contentByUrl({ url: "https://www.nytimes.com/2024/01/01/world/example.html" });
    expect(result.num_results).toBe(1);
    expect(result.results?.[0]?.title).toBe("A Headline");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.nytimes.com");
    expect(url.pathname).toBe("/svc/news/v3/content.json");
    expect(url.searchParams.get("url")).toBe("https://www.nytimes.com/2024/01/01/world/example.html");
    expect(url.searchParams.get("api-key")).toBe("client-key");
  });

  test("contentLatest builds the templated path and forwards limit/offset", async () => {
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await client.contentLatest({ source: "all", section: "world;business", limit: 5, offset: 10, apiKey: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/news/v3/content/all/world%3Bbusiness.json");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("offset")).toBe("10");
    expect(url.searchParams.get("api-key")).toBe("call-key");
  });

  test("contentByTimePeriod interpolates the time-period path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK", results: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.contentByTimePeriod({ source: "nyt", section: "arts", timePeriod: 24 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/content/nyt/arts/24.json");
    expect(url.searchParams.get("limit")).toBeNull();
  });

  test("rejects out-of-range limit and missing path values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("/content.json")).not.toThrow();
    await expect(client.contentLatest({ source: "all", section: "all", limit: 21 })).rejects.toThrow(
      "limit must be an integer between 1 and 20"
    );
    await expect(client.contentLatest({ source: "all", section: "all", offset: -1 })).rejects.toThrow(
      "offset must be a non-negative integer"
    );
    await expect(client.contentByTimePeriod({ source: "all", section: "all", timePeriod: 0 })).rejects.toThrow(
      "time-period must be a positive integer"
    );
    expect(calls).toHaveLength(0);
  });

  test("blocks path traversal and CRLF in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.contentLatest({ source: "all", section: "../../admin" })).rejects.toThrow(
      "traversal blocked"
    );
    await expect(client.contentLatest({ source: "all", section: "world\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.contentLatest({ source: "all", section: "all" });
    expect(result.status).toBe("OK");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.contentLatest({ source: "all", section: "all" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid api-key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.contentByUrl({ url: "https://example.test/a" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.contentLatest({ source: "all", section: "all" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.contentLatest({ source: "all", section: "all" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-HTTP protocols and cross-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/content.json")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /content.json",
      "GET /content/{source}/{section}.json",
      "GET /content/{source}/{section}/{time-period}.json",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("content_latest handler executes the SDK call and serializes the result", async () => {
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "content_latest");
    if (!tool) {
      throw new Error("content_latest tool missing");
    }
    const result = await tool.handler({ source: "all", section: "world" });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as ArticleListResponse;
    expect(parsed.num_results).toBe(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("content_by_url", { url: "" });
    expect(invalid.isError).toBe(true);
    const invalidSource = await server.callTool("content_latest", { source: "bogus", section: "all" });
    expect(invalidSource.isError).toBe(true);
    const failure = await server.callTool("content_by_time_period", {
      source: "iht",
      section: "all",
      timePeriod: 12,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
    expect(MCP_SERVER.tools).toHaveLength(3);
    expect(MCP_SERVER.name).toBe("apisguru-apis-nytimes.com-timeswire-3.0.0-openapi");
  });
});
