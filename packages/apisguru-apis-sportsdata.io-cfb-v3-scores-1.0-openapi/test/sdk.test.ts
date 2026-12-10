import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CfbScoresClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const GAME = {
  GameID: 12345,
  Season: 2019,
  SeasonType: 1,
  Week: 3,
  Status: "Final",
  AwayTeam: "ALA",
  HomeTeam: "UGA",
  AwayTeamScore: 24,
  HomeTeamScore: 27,
  IsClosed: true,
  GlobalGameID: 90012345,
  GlobalAwayTeamID: 900001,
  GlobalHomeTeamID: 900002,
  AwayTeamID: 1,
  HomeTeamID: 2,
  StadiumID: 77,
};

const SEASON = {
  Season: 2019,
  StartYear: 2019,
  EndYear: 2020,
  Description: "2019-2020",
  ApiSeason: "2019REG",
  ApiWeek: 3,
};

const TEAM = {
  TeamID: 1,
  GlobalTeamID: 900001,
  StadiumID: 77,
  Key: "ALA",
  School: "Alabama",
  Name: "Alabama Crimson Tide",
  Conference: "SEC",
  Active: true,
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
    const headers: Record<string, string> = {};
    if (init?.headers instanceof Headers) {
      init.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
    }
    calls.push({ url: String(input), method: init?.method ?? "GET", headers });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS declares every spec path exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(22);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /{format}/Games/{season}");
    expect(keys).toContain("GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}");
  });

  test("MCP_TOOLS mirror the SDK endpoint manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path,
      );
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(tool?.operationId).toBe(endpoint.operationId);
    }
  });
});

describe("CfbScoresClient", () => {
  test("builds the JSON format path and sends the subscription key header", async () => {
    const mock = makeFetch([jsonResponse(true)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "sub-key" });
    const result = await client.areGamesInProgress();

    expect(result).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure-api.sportsdata.io");
    expect(url.pathname).toBe("/v3/cfb/scores/JSON/AreAnyGamesInProgress");
    expect(call?.headers["ocp-apim-subscription-key"]).toBe("sub-key");
  });

  test("uses the XML format segment when configured and appends the query key", async () => {
    const mock = makeFetch([jsonResponse([TEAM])]);
    const client = new CfbScoresClient({ fetch: mock.fetch, format: "XML", apiKey: "query-key" });
    const teams = await client.teams();

    expect(teams.length).toBe(1);
    expect(teams[0]?.School).toBe("Alabama");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/cfb/scores/XML/Teams");
    expect(url.searchParams.get("key")).toBe("query-key");
  });

  test("substitutes and encodes path parameters", async () => {
    const mock = makeFetch([jsonResponse([GAME]), jsonResponse([]), jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch });

    await client.schedules("2019POST");
    await client.gamesByDate("2016-SEP-01");
    await client.teamGameStatsBySeason("2019", "7", "10");

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v3/cfb/scores/JSON/Games/2019POST");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/v3/cfb/scores/JSON/GamesByDate/2016-SEP-01",
    );
    expect(new URL(mock.calls[2]?.url ?? "").pathname).toBe(
      "/v3/cfb/scores/JSON/TeamGameStatsBySeason/2019/7/10",
    );
  });

  test("rejects path traversal in path parameters", () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.playersByTeam("../admin")).toThrow("Invalid path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SEASON),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const season = await client.currentSeasonDetails();

    expect(season.Season).toBe(2019);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse([GAME]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const games = await client.gamesByWeek("2019", "3");

    expect(games.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.stadiums()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.currentSeason()).rejects.toBeInstanceOf(ApiError);
  });

  test("returns an empty body as undefined", async () => {
    const mock = makeFetch([rawResponse("")]);
    const client = createClient({ fetch: mock.fetch });
    const week = await client.currentWeek();

    expect(week).toBeUndefined();
  });

  test("blocks CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse([])]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });

    await expect(client.injuredPlayers()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP tool handlers", () => {
  test("games_by_week handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse([GAME])]);
    const originalFetch = globalThis.fetch;
    globalThis.fetch = mock.fetch;
    try {
      const tool = findTool("games_by_week");
      expect(tool).toBeDefined();
      const parsed = tool?.inputSchema.safeParse({ season: "2019", week: "3", format: "JSON" });
      expect(parsed?.success).toBe(true);
      if (!tool) return;

      const result = await tool.handler({ season: "2019", week: "3", format: "JSON" });
      expect(Array.isArray(result)).toBe(true);
      const url = new URL(mock.calls[0]?.url ?? "");
      expect(url.pathname).toBe("/v3/cfb/scores/JSON/GamesByWeek/2019/3");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test("schemas reject unknown properties and empty path parameters", () => {
    const tool = findTool("player_details_by_player");
    expect(tool?.inputSchema.safeParse({ playerid: "50002016" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ playerid: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ playerid: "1", surprise: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ playerid: "1", format: "YAML" }).success).toBe(false);
  });
});
