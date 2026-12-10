import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
  type News,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const sampleNews: News[] = [
  {
    NewsID: 1234567,
    Title: "Knicks rest starters",
    Content: "Full premium story body.",
    Author: "RotoBaller",
    Source: "RotoBaller",
    Team: "NYK",
    TeamID: 12,
    PlayerID: 10000507,
    Updated: "2017-07-31T12:00:00",
    Url: "https://www.rotoballer.com/story/1234567",
    Categories: "injury",
    TimeAgo: "3 minutes ago",
  },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{format}/RotoBallerPremiumNews",
      "GET /{format}/RotoBallerPremiumNewsByDate/{date}",
      "GET /{format}/RotoBallerPremiumNewsByPlayerID/{playerid}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/{format}/RotoBallerPremiumNewsByDate/{date}", { format: "json", date: "2017-JUL-31" })).toBe(
      "/json/RotoBallerPremiumNewsByDate/2017-JUL-31"
    );
    expect(() => fillPath("/{format}/RotoBallerPremiumNews", {})).toThrow("Missing path parameter: format");
    expect(() => fillPath("/{format}/RotoBallerPremiumNewsByDate/{date}", { format: "json", date: "../etc" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("OrchidClient", () => {
  test("premiumNews hits the format path and decodes the news array", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleNews));
    const client = new OrchidClient({ fetch });
    const news = await client.premiumNews();
    expect(news).toEqual(sampleNews);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/nba/news-rotoballer/json/RotoBallerPremiumNews");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscription key header and query key are forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, subscriptionKey: "sub-key", apiKey: "query-key" });
    await client.premiumNews({ format: "xml" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nba/news-rotoballer/xml/RotoBallerPremiumNews");
    expect(url.searchParams.get("key")).toBe("query-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
  });

  test("premiumNewsByDate and premiumNewsByPlayer interpolate their parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleNews));
    const client = new OrchidClient({ fetch });
    await client.premiumNewsByDate({ date: "2017-JUL-31" });
    await client.premiumNewsByPlayer({ playerid: "10000507", format: "xml" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/nba/news-rotoballer/json/RotoBallerPremiumNewsByDate/2017-JUL-31");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/v3/nba/news-rotoballer/xml/RotoBallerPremiumNewsByPlayerID/10000507"
    );
  });

  test("XML responses are returned as raw text", async () => {
    const xml = "<ArrayOfNews><News><NewsID>1</NewsID></News></ArrayOfNews>";
    const { fetch } = mockFetch(() => new Response(xml, { status: 200, headers: { "Content-Type": "text/xml" } }));
    const client = new OrchidClient({ fetch });
    await expect(client.premiumNews({ format: "xml" })).resolves.toBe(xml);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleNews)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.premiumNews()).resolves.toEqual(sampleNews);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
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
    await expect(client.premiumNews()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.premiumNews()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.premiumNews({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/json/RotoBallerPremiumNews")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "value\r\nInjected: 1" } });
    await expect(client.premiumNews()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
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
    const { fetch } = mockFetch(() => json(sampleNews));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "premium_news");
    if (!tool) {
      throw new Error("premium_news tool missing");
    }
    const result = await tool.handler({ format: "json" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual(sampleNews);
  });

  test("date and player tools validate input and report HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("premium_news_by_player", { playerid: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("premium_news_by_date", { date: "2017-JUL-31" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/nba/news-rotoballer/json/RotoBallerPremiumNewsByDate/2017-JUL-31");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
