import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Article,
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

const SAMPLE_ARTICLES: Article[] = [
  {
    ArticleID: 1,
    Title: "Trade deadline primer",
    Source: "RotoBaller",
    Updated: "2017-07-31T10:00:00",
    Content: "Body",
    Url: "https://example.test/a/1",
    TermsOfUse: "terms",
    Author: "Jane Doe",
    Players: [{ PlayerID: 10000507, Name: "Mike Trout", TeamID: 1, Team: "LAA", Position: "OF" }],
  },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{format}/RotoBallerArticles",
      "GET /{format}/RotoBallerArticlesByDate/{date}",
      "GET /{format}/RotoBallerArticlesByPlayerID/{playerid}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getArticles hits the format path and decodes articles", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_ARTICLES));
    const client = new OrchidClient({ fetch });
    const articles = await client.getArticles();
    expect(articles).toEqual(SAMPLE_ARTICLES);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/mlb/articles-rotoballer/json/RotoBallerArticles"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the subscription key header and honours the xml format", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, apiKey: "subscription-key" });
    await client.getArticles({ format: "xml" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/mlb/articles-rotoballer/xml/RotoBallerArticles");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("subscription-key");
  });

  test("getArticlesByDate encodes the date path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_ARTICLES));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const articles = await client.getArticlesByDate({ date: "2017-JUL-31" });
    expect(articles).toEqual(SAMPLE_ARTICLES);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/json/RotoBallerArticlesByDate/2017-JUL-31");
  });

  test("getArticlesByPlayerId accepts numeric ids", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getArticlesByPlayerId({ playerid: 10000507, format: "json" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/mlb/articles-rotoballer/json/RotoBallerArticlesByPlayerID/10000507");
  });

  test("rejects path traversal segments", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("/json/../secret")).toThrow("Invalid path segment");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_ARTICLES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getArticles()).resolves.toEqual(SAMPLE_ARTICLES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getArticles().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getArticles()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getArticles()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getArticles({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/json/RotoBallerArticles")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{format}/RotoBallerArticles",
      "GET /{format}/RotoBallerArticlesByDate/{date}",
      "GET /{format}/RotoBallerArticlesByPlayerID/{playerid}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("rotoballer_articles handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_ARTICLES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "rotoballer_articles");
    if (!tool) {
      throw new Error("rotoballer_articles tool missing");
    }
    const result = await tool.handler({ format: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SAMPLE_ARTICLES));
  });

  test("by-date and by-player handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalidDate = await server.callTool("rotoballer_articles_by_date", { date: "" });
    expect(invalidDate.isError).toBe(true);
    const invalidFormat = await server.callTool("rotoballer_articles_by_player", {
      playerid: "1",
      format: "yaml",
    });
    expect(invalidFormat.isError).toBe(true);
    const failure = await server.callTool("rotoballer_articles_by_player", { playerid: 10000507 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
