import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const article = {
  ArticleID: 42,
  Author: "RotoBaller Staff",
  Content: "Trade analysis",
  Players: [{ Name: "Josh Allen", PlayerID: 10000507, Position: "QB", Team: "BUF", TeamID: 2 }],
  Source: "RotoBaller",
  TermsOfUse: "https://www.rotoballer.com",
  Title: "Weekly recap",
  Updated: "2017-09-01T12:00:00",
  Url: "https://www.rotoballer.com/weekly-recap",
};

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
  test("rotoballerArticles hits the default json path and decodes the article array", async () => {
    const { fetch, calls } = mockFetch(() => json([article]));
    const client = new OrchidClient({ fetch, apiKey: "subscription-key" });
    const result = await client.rotoballerArticles();
    expect(result).toEqual([article]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/nfl/articles-rotoballer/json/RotoBallerArticles"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("subscription-key");
  });

  test("rotoballerArticlesByDate encodes the date segment and honours the xml format", async () => {
    const { fetch, calls } = mockFetch(() => json([article]));
    const client = createClient({ fetch, format: "xml" });
    await client.rotoballerArticlesByDate("2017-JUL-31");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nfl/articles-rotoballer/xml/RotoBallerArticlesByDate/2017-JUL-31");
    expect(url.search).toBe("");
  });

  test("rotoballerArticlesByPlayer accepts numeric ids and sends the query auth key", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({
      fetch,
      apiKey: "query-key",
      apiKeyLocation: "query",
      baseUrl: "https://example.test/api/",
    });
    await client.rotoballerArticlesByPlayer(10000507, { format: "json" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/json/RotoBallerArticlesByPlayerID/10000507");
    expect(url.searchParams.get("key")).toBe("query-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
  });

  test("rejects a missing required path parameter", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.rotoballerArticlesByDate("")).rejects.toThrow("Missing required path parameter: date");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([article])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.rotoballerArticles()).resolves.toEqual([article]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.rotoballerArticlesByPlayer("10000507").catch((err: unknown) => err);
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
    await expect(client.rotoballerArticles()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.rotoballerArticles()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.rotoballerArticles({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/json/RotoBallerArticles")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json([]));
    const injected = new OrchidClient({ fetch, apiKey: "bad\r\nvalue" });
    await expect(injected.rotoballerArticles()).rejects.toThrow("Invalid CRLF sequence in header value");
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
    const { fetch } = mockFetch(() => json([article]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "rotoballer_articles");
    if (!tool) {
      throw new Error("rotoballer_articles tool missing");
    }
    const result = await tool.handler({ format: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([article]));
  });

  test("rotoballer_articles_by_date handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("rotoballer_articles_by_date", { date: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("rotoballer_articles_by_date", { date: "2017-JUL-31" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("rotoballer_articles_by_player handler forwards numeric ids to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json([article]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("rotoballer_articles_by_player", { playerid: 10000507 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/nfl/articles-rotoballer/json/RotoBallerArticlesByPlayerID/10000507"
    );
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
