import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FORMATS,
  OrchidClient,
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

const article = {
  Author: "RotoBaller",
  Categories: "Injury",
  Content: "Hamstring issue.",
  NewsID: 12345,
  OriginalSource: "RotoBaller",
  OriginalSourceUrl: "https://www.rotoballer.com/",
  PlayerID: 10000507,
  PlayerID2: null,
  Source: "RotoBaller",
  Team: "WAS",
  Team2: null,
  TeamID: 30,
  TeamID2: null,
  TermsOfUse: "Terms",
  TimeAgo: "2 hours ago",
  Title: "Player limited in practice",
  Updated: "2017-08-01T12:00:00",
  Url: "https://www.rotoballer.com/news/12345",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{format}/RotoBallerPremiumNews",
      "GET /{format}/RotoBallerPremiumNewsByDate/{date}",
      "GET /{format}/RotoBallerPremiumNewsByPlayerID/{playerid}",
      "GET /{format}/RotoBallerPremiumNewsByTeam/{team}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("exposes the formats allowed by the spec", () => {
    expect([...FORMATS]).toEqual(["xml", "json"]);
  });
});

describe("OrchidClient", () => {
  test("premiumNews requests the default JSON feed", async () => {
    const { fetch, calls } = mockFetch(() => json([article]));
    const client = new OrchidClient({ fetch });
    const news = await client.premiumNews();
    expect(news).toHaveLength(1);
    expect(news[0]?.NewsID).toBe(12345);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/nfl/news-rotoballer/json/RotoBallerPremiumNews"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("premiumNewsByDate interpolates the date and format path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([article]));
    const client = createClient({ fetch });
    await client.premiumNewsByDate({ date: "2017-JUL-31", format: "xml" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nfl/news-rotoballer/xml/RotoBallerPremiumNewsByDate/2017-JUL-31");
  });

  test("premiumNewsByPlayer accepts numeric and string player IDs", async () => {
    const { fetch, calls } = mockFetch(() => json([article]));
    const client = new OrchidClient({ fetch });
    await client.premiumNewsByPlayer({ playerId: 10000507 });
    await client.premiumNewsByPlayer({ playerId: "10000508" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/v3/nfl/news-rotoballer/json/RotoBallerPremiumNewsByPlayerID/10000507",
      "/v3/nfl/news-rotoballer/json/RotoBallerPremiumNewsByPlayerID/10000508",
    ]);
  });

  test("premiumNewsByTeam honours a custom baseUrl and sends the subscription key", async () => {
    const { fetch, calls } = mockFetch(() => json([article]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/", apiKey: "secret-key" });
    const news = await client.premiumNewsByTeam({ team: "WAS" });
    expect(news[0]?.Team).toBe("WAS");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/json/RotoBallerPremiumNewsByTeam/WAS");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
  });

  test("returns raw text for XML responses", async () => {
    const xml = "<News><NewsID>1</NewsID></News>";
    const { fetch } = mockFetch(
      () => new Response(xml, { status: 200, headers: { "Content-Type": "application/xml" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.premiumNews({ format: "xml" });
    expect(String(result)).toBe(xml);
  });

  test("rejects missing path parameters and path traversal attempts", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.premiumNewsByTeam({ team: "" })).rejects.toThrow("Missing required path parameter");
    await expect(client.premiumNewsByTeam({ team: "../admin" })).rejects.toThrow("Invalid path parameter team");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([article])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const news = await client.premiumNews();
    expect(news).toHaveLength(1);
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
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.premiumNews()).rejects.toThrow("HTTP 401");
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
    await expect(client.premiumNews({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/json/RotoBallerPremiumNews")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json([]));
    const injected = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(injected.premiumNews()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{format}/RotoBallerPremiumNews",
      "GET /{format}/RotoBallerPremiumNewsByDate/{date}",
      "GET /{format}/RotoBallerPremiumNewsByPlayerID/{playerid}",
      "GET /{format}/RotoBallerPremiumNewsByTeam/{team}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("premium_news handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([article]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "premium_news");
    if (!tool) {
      throw new Error("premium_news tool missing");
    }
    const result = await tool.handler({ format: "json" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(1);
  });

  test("premium_news_by_date validates input and forwards the date", async () => {
    const { fetch, calls } = mockFetch(() => json([article]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("premium_news_by_date", { date: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("premium_news_by_date", { date: "2017-SEP-01" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/nfl/news-rotoballer/json/RotoBallerPremiumNewsByDate/2017-SEP-01"
    );
  });

  test("premium_news_by_team reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("premium_news_by_team", { team: "WAS" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
    expect(server.listTools().map((tool) => tool.name)).toEqual([
      "premium_news",
      "premium_news_by_date",
      "premium_news_by_player",
      "premium_news_by_team",
    ]);
  });
});
