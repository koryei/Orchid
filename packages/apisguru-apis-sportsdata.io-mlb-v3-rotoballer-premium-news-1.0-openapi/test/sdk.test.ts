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

const newsItem = {
  Author: "RotoBaller Staff",
  Categories: "Injury",
  Content: "Player is day-to-day.",
  NewsID: 12345,
  OriginalSource: "RotoBaller",
  OriginalSourceUrl: "https://www.rotoballer.com/player-news",
  PlayerID: 10000507,
  PlayerID2: null,
  Source: "RotoBaller",
  Team: "NYY",
  Team2: null,
  TeamID: 31,
  TeamID2: null,
  TermsOfUse: "Terms",
  TimeAgo: "5 minutes ago",
  Title: "Player exits with tightness",
  Updated: "2017-07-31T12:00:00",
  Url: "https://www.rotoballer.com/news/12345",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{format}/RotoBallerPremiumNews",
      "GET /{format}/RotoBallerPremiumNewsByDate/{date}",
      "GET /{format}/RotoBallerPremiumNewsByPlayerID/{playerid}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("premiumNews hits the format path and decodes a JSON array", async () => {
    const { fetch, calls } = mockFetch(() => json([newsItem]));
    const client = new OrchidClient({ fetch });
    const news = await client.premiumNews();
    expect(news).toEqual([newsItem]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/mlb/news-rotoballer/json/RotoBallerPremiumNews"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("premiumNewsByDate encodes the date segment and honours format", async () => {
    const { fetch, calls } = mockFetch(() => json([newsItem]));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const result = await client.premiumNewsByDate("2017-JUL-31", { format: "xml" });
    expect(result).toEqual([newsItem]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/v3/mlb/news-rotoballer/xml/RotoBallerPremiumNewsByDate/2017-JUL-31"
    );
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
  });

  test("premiumNewsByPlayer accepts numeric ids and per-call keys", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/news/" });
    await client.premiumNewsByPlayer(10000507, { apiKey: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/news/json/RotoBallerPremiumNewsByPlayerID/10000507");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("call-key");
  });

  test("rejects an empty required path parameter", () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    expect(() => client.premiumNewsByDate("   ")).toThrow("Missing required path parameter: date");
    expect(() => client.premiumNewsByPlayer("", {})).toThrow("Missing required path parameter: playerid");
    expect(() => client.premiumNews({ format: " " as never })).toThrow("Missing required path parameter: format");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([newsItem])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.premiumNews()).resolves.toEqual([newsItem]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.premiumNews().catch((err: unknown) => err);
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
    await expect(client.premiumNewsByPlayer("10000507")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.premiumNews()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.premiumNewsByDate("2017-JUL-31", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/json/RotoBallerPremiumNews")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.premiumNews()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{format}/RotoBallerPremiumNews",
      "GET /{format}/RotoBallerPremiumNewsByDate/{date}",
      "GET /{format}/RotoBallerPremiumNewsByPlayerID/{playerid}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("premium_news handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([newsItem]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "premium_news");
    if (!tool) {
      throw new Error("premium_news tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([newsItem]));
  });

  test("premium_news_by_date handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("premium_news_by_date", { date: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("premium_news_by_date", { date: "2017-JUL-31" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("premium_news_by_player handler forwards numeric ids", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("premium_news_by_player", { playerid: 10000507, format: "xml" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/mlb/news-rotoballer/xml/RotoBallerPremiumNewsByPlayerID/10000507"
    );
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
