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

const GAME_FEED: PlayByPlay = {
  Game: {
    GameID: 14620,
    Season: 2017,
    SeasonType: 1,
    IsClosed: true,
    HomeTeam: "LAL",
    AwayTeam: "BOS",
    AwayTeamID: 2,
    HomeTeamID: 13,
    GlobalAwayTeamID: 2002,
    GlobalHomeTeamID: 2013,
    GlobalGameID: 214620,
    HomeTeamScore: 3,
    AwayTeamScore: 0,
    Status: "InProgress",
    Quarter: "1",
  },
  Plays: [
    { PlayID: 1, QuarterID: 1, Sequence: 1, Type: "Jump Ball", Description: "Start of game" },
    { PlayID: 2, QuarterID: 1, Sequence: 2, Type: "3 Pointer", Points: 3, ShotMade: true },
  ],
  Quarters: [{ GameID: 14620, QuarterID: 1, Number: 1, Name: "1", HomeScore: 3, AwayScore: 0 }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /{format}/PlayByPlay/{gameid}",
      "GET /{format}/PlayByPlayDelta/{date}/{minutes}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("playByPlay builds the templated path and sends the subscription key header", async () => {
    const { fetch, calls } = mockFetch(() => json(GAME_FEED));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const feed = await client.playByPlay({ format: "JSON", gameid: "14620" });

    expect(feed).toEqual(GAME_FEED);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/nba/pbp/JSON/PlayByPlay/14620");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("playByPlayDelta interpolates date and minutes and returns an array feed", async () => {
    const { fetch, calls } = mockFetch(() => json([GAME_FEED]));
    const client = createClient({ fetch, baseUrl: "https://example.test/v3/nba/pbp/" });
    const delta = await client.playByPlayDelta({
      format: "XML",
      date: "2016-OCT-31",
      minutes: "all",
    });

    expect(delta).toHaveLength(1);
    expect(delta[0]?.Game?.GameID).toBe(14620);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v3/nba/pbp/XML/PlayByPlayDelta/2016-OCT-31/all");
  });

  test("queryKey option moves the subscription key into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json(GAME_FEED));
    const client = new OrchidClient({ fetch, apiKey: "secret-key", queryKey: true });
    await client.playByPlay({ format: "JSON", gameid: "16905" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
  });

  test("rejects path traversal and slash injection in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(GAME_FEED));
    const client = new OrchidClient({ fetch });
    await expect(client.playByPlay({ format: "JSON", gameid: "../../admin" })).rejects.toThrow(
      "Invalid path parameter"
    );
    await expect(client.playByPlayDelta({ format: "JSON", date: "a/b", minutes: "1" })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([GAME_FEED])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.playByPlayDelta({
      format: "JSON",
      date: "2017-JAN-15",
      minutes: "5",
    });

    expect(result).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.playByPlay({ format: "JSON", gameid: "1" }).catch((err: unknown) => err);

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
    await expect(client.playByPlay({ format: "JSON", gameid: "1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.playByPlay({ format: "JSON", gameid: "1" })).rejects.toThrow(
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
    await expect(
      client.playByPlay({ format: "JSON", gameid: "1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/JSON/PlayByPlay/1")).toThrow("Unsupported protocol");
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

  test("play_by_play handler executes the SDK call through the mock transport", async () => {
    const { fetch, calls } = mockFetch(() => json(GAME_FEED));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "play_by_play");
    if (!tool) {
      throw new Error("play_by_play tool missing");
    }
    const result = await tool.handler({ format: "JSON", gameid: "14620" });

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(GAME_FEED);
    expect(calls[0]?.url).toContain("/JSON/PlayByPlay/14620");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const invalidFormat = await server.callTool("play_by_play", { format: "CSV", gameid: "1" });
    expect(invalidFormat.isError).toBe(true);

    const missingParam = await server.callTool("play_by_play_delta", { format: "JSON" });
    expect(missingParam.isError).toBe(true);

    const failure = await server.callTool("play_by_play_delta", {
      format: "JSON",
      date: "2017-JAN-15",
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
