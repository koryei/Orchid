import { describe, expect, test } from "bun:test";
import { ApiError, LolProjectionsClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  DfsSlatesByDateInput,
  MCP_TOOLS,
  PlayerGameProjectionStatsByPlayerInput,
  createDfsSlatesByDateTool,
  createProjectedPlayerGameStatsByPlayerTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const SLATE = {
  SlateID: 22913,
  Operator: "DraftKings",
  OperatorName: "DraftKings",
  OperatorDay: "2019-01-20",
  OperatorGameType: "Classic",
  OperatorStartTime: "2019-01-20T17:00:00",
  NumberOfGames: 4,
  IsMultiDaySlate: false,
  SalaryCap: 50000,
  SlateRosterSlots: ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"],
  VideoGameId: 3,
  DfsSlateGames: [{ SlateGameID: 1, SlateID: 22913, GameID: 15413 }],
  DfsSlatePlayers: [{ SlatePlayerID: 1, SlateID: 22913, PlayerID: 100001500, OperatorPosition: "MID" }],
};

const PROJECTION = {
  PlayerId: 100001500,
  GameId: 15413,
  TeamId: 4,
  OpponentId: 7,
  Name: "Bjergsen",
  Team: "TSM",
  Opponent: "C9",
  Position: "MID",
  FantasyPoints: 31.5,
  Kills: 5,
  Deaths: 2,
  Assists: 9,
  Games: 1,
  Matches: 1,
  IsClosed: false,
  Day: "2019-01-20",
  DateTime: "2019-01-20T17:00:00",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover every OpenAPI operation", () => {
    const expected = [
      "GET /{format}/DfsSlatesByDate/{date}",
      "GET /{format}/PlayerGameProjectionStatsByDate/{date}",
      "GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
    ];
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(sdkKeys).toEqual(expected);

    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(toolKeys).toEqual(expected);

    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("dfs_slates_by_date")?.operationId).toBe("DfsSlatesByDate");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("LolProjectionsClient", () => {
  test("builds the DfsSlatesByDate URL and forwards the subscription key header", async () => {
    const mock = makeFetch([jsonResponse([SLATE])]);
    const client = createClient({ fetch: mock.fetch, apiKey: "sub-key" });
    const slates = await client.dfsSlatesByDate("json", "2019-01-20");

    expect(slates).toHaveLength(1);
    expect(slates[0]?.Operator).toBe("DraftKings");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure-api.sportsdata.io");
    expect(url.pathname).toBe("/v3/lol/projections/json/DfsSlatesByDate/2019-01-20");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
  });

  test("encodes player ids and honours a custom base URL", async () => {
    const mock = makeFetch([jsonResponse([PROJECTION])]);
    const client = new LolProjectionsClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3/lol" });
    const stats = await client.projectedPlayerGameStatsByPlayer("xml", "2019-01-20", "100001500");

    expect(stats[0]?.Name).toBe("Bjergsen");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/lol/xml/PlayerGameProjectionStatsByPlayer/2019-01-20/100001500");
  });

  test("retries a 429 response with Retry-After before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse([PROJECTION]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const stats = await client.projectedPlayerGameStatsByDate("json", "2019-01-20");

    expect(stats[0]?.PlayerId).toBe(100001500);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse([SLATE]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const slates = await client.dfsSlatesByDate("json", "2019-01-20");

    expect(slates).toHaveLength(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.dfsSlatesByDate("json", "2019-01-20")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.dfsSlatesByDate("json", "2019-01-20")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty date before issuing a request", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.dfsSlatesByDate("json", "")).rejects.toThrow("date is required");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("dfs_slates_by_date handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse([SLATE])]);
    const tool = createDfsSlatesByDateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ format: "json", date: "2019-01-20" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const slates = await tool.handler(parsed.data);
    expect(slates[0]?.SlateID).toBe(22913);
    expect(mock.calls.length).toBe(1);
  });

  test("projected_player_game_stats_by_player handler passes the player id through", async () => {
    const mock = makeFetch([jsonResponse([PROJECTION])]);
    const tool = createProjectedPlayerGameStatsByPlayerTool({ fetch: mock.fetch });
    const stats = await tool.handler({ format: "json", date: "2019-01-20", playerId: "100001500" });

    expect(stats[0]?.FantasyPoints).toBe(31.5);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/v3/lol/projections/json/PlayerGameProjectionStatsByPlayer/2019-01-20/100001500",
    );
  });

  test("schemas reject unknown formats, bad dates and extra properties", () => {
    expect(DfsSlatesByDateInput.safeParse({ format: "csv", date: "2019-01-20" }).success).toBe(false);
    expect(DfsSlatesByDateInput.safeParse({ format: "json", date: "20/01/2019" }).success).toBe(false);
    expect(DfsSlatesByDateInput.safeParse({ format: "json", date: "2019-01-20", extra: true }).success).toBe(false);
    expect(
      PlayerGameProjectionStatsByPlayerInput.safeParse({ format: "json", date: "2019-01-20", playerId: "" }).success,
    ).toBe(false);
  });
});
