import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PlayByPlay,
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

const FEED: PlayByPlay = {
  Game: {
    GameID: 14620,
    HomeTeamID: 5,
    AwayTeamID: 7,
    GlobalGameID: 1,
    GlobalHomeTeamID: 2,
    GlobalAwayTeamID: 3,
    Season: 2018,
    SeasonType: 2,
  },
  Plays: [{ PlayID: 1, PeriodID: 1, Sequence: 1, Type: "goal", Description: "Goal scored" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{format}/PlayByPlay/{gameid}",
      "GET /{format}/PlayByPlayDelta/{date}/{minutes}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("playByPlay decodes the feed and builds the templated path", async () => {
    const { fetch, calls } = mockFetch(() => json(FEED));
    const client = new OrchidClient({ fetch, subscriptionKey: "client-key" });
    const feed = await client.playByPlay({ gameId: "14620" });
    expect(feed.Game?.GameID).toBe(14620);
    expect(feed.Plays?.[0]?.Type).toBe("goal");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nhl/pbp/JSON/PlayByPlay/14620");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("client-key");
  });

  test("playByPlayDelta builds the date path and returns the delta array", async () => {
    const { fetch, calls } = mockFetch(() => json([FEED]));
    const client = createClient({ fetch, baseUrl: "https://example.test/pbp/" });
    const result = await client.playByPlayDelta({ date: "2018-JAN-31", minutes: "all" });
    expect(result).toHaveLength(1);
    expect(result[0]?.Game?.GameID).toBe(14620);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/pbp/JSON/PlayByPlayDelta/2018-JAN-31/all");
    expect(url.searchParams.get("key")).toBeNull();
  });

  test("XML format is honoured in the path segment", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/pbp" });
    expect(client.buildUrl("/XML/PlayByPlay/14620").pathname).toBe("/pbp/XML/PlayByPlay/14620");
  });

  test("per-call subscription key overrides the client key", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, subscriptionKey: "client-key" });
    await client.playByPlayDelta({ date: "2017-OCT-01", minutes: "2", subscriptionKey: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("call-key");
  });

  test("rejects path traversal in path parameters before fetching", async () => {
    const { fetch, calls } = mockFetch(() => json(FEED));
    const client = new OrchidClient({ fetch });
    await expect(client.playByPlay({ gameId: "../secrets" })).rejects.toThrow("Invalid path parameter");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(FEED)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.playByPlay({ gameId: "16905" })).resolves.toEqual(FEED);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.playByPlay({ gameId: "14620" }).catch((err: unknown) => err);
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
    await expect(client.playByPlay({ gameId: "14620" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.playByPlay({ gameId: "14620" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.playByPlay({ gameId: "14620" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/JSON/PlayByPlay/14620")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{format}/PlayByPlay/{gameid}",
      "GET /{format}/PlayByPlayDelta/{date}/{minutes}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("nhl_play_by_play handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(FEED));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "nhl_play_by_play");
    if (!tool) {
      throw new Error("nhl_play_by_play tool missing");
    }
    const result = await tool.handler({ gameId: "14620" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").Game.GameID).toBe(14620);
  });

  test("nhl_play_by_play_delta validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("nhl_play_by_play_delta", { date: "not-a-date", minutes: "1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("nhl_play_by_play_delta", {
      date: "2018-JAN-31",
      minutes: "1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
