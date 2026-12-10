import { describe, expect, test } from "bun:test";
import { ApiError, NflScoresClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const TEAMS = [
  {
    TeamID: 2,
    Key: "WAS",
    City: "Washington",
    Name: "Commanders",
    FullName: "Washington Commanders",
    Conference: "NFC",
    Division: "East",
    StadiumDetails: { StadiumID: 1, Name: "FedExField", City: "Landover", Capacity: 82000 },
  },
];

const SCORES = [
  {
    ScoreID: 1,
    GameKey: "20231105_ARI_CLE",
    Season: 2023,
    SeasonType: 1,
    Week: 9,
    AwayTeam: "ARI",
    HomeTeam: "CLE",
    AwayScore: 0,
    HomeScore: 27,
    Status: "Final",
    Quarter: "Final",
  },
];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers ?? {}),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers 40 operations and MCP_TOOLS matches every one", () => {
    expect(SDK_ENDPOINTS.length).toBe(40);
    expect(MCP_TOOLS.length).toBe(40);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(sdkKeys.size).toBe(40);
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });

  test("tools are addressable by semantic name", () => {
    expect(findTool("scores_by_week")?.path).toBe("/{format}/ScoresByWeek/{season}/{week}");
    expect(findTool("teams_all")?.operationId).toBe("TeamsAll");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("NflScoresClient", () => {
  test("builds the URL from base path, format and season and parses the payload", async () => {
    const mock = makeFetch([jsonResponse(TEAMS)]);
    const client = createClient({ fetch: mock.fetch });
    const teams = await client.teamsBySeason({ season: "2023REG" });

    expect(teams[0]?.FullName).toBe("Washington Commanders");
    expect(teams[0]?.StadiumDetails?.Name).toBe("FedExField");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure-api.sportsdata.io");
    expect(url.pathname).toBe("/v3/nfl/scores/JSON/Teams/2023REG");
  });

  test("percent-encodes path parameters and rejects traversal attempts", async () => {
    const mock = makeFetch([jsonResponse(SCORES)]);
    const client = createClient({ fetch: mock.fetch });
    await client.scoresByWeek({ season: "2023 REG", week: "9" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nfl/scores/JSON/ScoresByWeek/2023%20REG/9");

    await expect(client.scoresByWeek({ season: "../etc", week: "9" })).rejects.toThrow("Unsafe path parameter");
  });

  test("sends the subscription key header when an api key is configured", async () => {
    const mock = makeFetch([jsonResponse(SCORES)]);
    const client = new NflScoresClient({ fetch: mock.fetch, apiKey: "sub-key" });
    await client.scoresByDate({ date: "2021-SEP-12" });

    expect(mock.calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
  });

  test("supports query-style api keys and explicit XML format", async () => {
    const mock = makeFetch([jsonResponse(SCORES)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "q-key", apiKeyInQuery: true });
    await client.scoresBySeason({ season: "2023", format: "XML" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("q-key");
    expect(url.pathname).toBe("/v3/nfl/scores/XML/Scores/2023");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(SCORES)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const scores = await client.scoresByWeek({ season: "2023", week: "9" });

    expect(scores[0]?.HomeScore).toBe(27);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(TEAMS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const teams = await client.teamsActive();

    expect(teams[0]?.Key).toBe("WAS");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.playerDetails({ playerid: "999999" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("returns text bodies verbatim when the response is not JSON", async () => {
    const mock = makeFetch([new Response("<xml/>", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.ping({ seconds: "0", format: "XML" });

    expect(result).toBe("<xml/>");
  });
});

describe("MCP tool handlers", () => {
  test("scores_by_week handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(SCORES)]);
    const tool = createTools({ fetch: mock.fetch }).find((entry) => entry.name === "scores_by_week");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ season: "2023", week: "9" });
    expect(parsed?.success).toBe(true);

    const result = (await tool?.handler({ season: "2023", week: "9" })) as typeof SCORES;
    expect(result[0]?.AwayTeam).toBe("ARI");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nfl/scores/JSON/ScoresByWeek/2023/9");
  });

  test("schema rejects unknown properties and missing path parameters", () => {
    const tool = findTool("scores_by_week");
    expect(tool?.inputSchema.safeParse({ season: "2023", week: "9", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ season: "2023" }).success).toBe(false);
  });

  test("timeframes schema restricts the type enum", () => {
    const tool = findTool("timeframes");
    expect(tool?.inputSchema.safeParse({ type: "current" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ type: "bogus" }).success).toBe(false);
  });

  test("handler surfaces an ApiError from a failing upstream response", async () => {
    const mock = makeFetch([jsonResponse({ error: "boom" }, 500)]);
    const tool = createTools({ fetch: mock.fetch, maxRetries: 0 }).find((entry) => entry.name === "news");
    await expect(tool?.handler({})).rejects.toBeInstanceOf(ApiError);
  });
});
