import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { CsgoStatsApiError, CsgoStatsClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; queryApiKey?: string } = {}
): CsgoStatsClient {
  return new CsgoStatsClient({
    apiKey: "test-subscription-key",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    queryApiKey: extra.queryApiKey,
  });
}

describe("CsgoStatsClient", () => {
  test("teams issues an authenticated GET on the json teams path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, [{ TeamId: 100000001, Active: true, Name: "Natus Vincere" }])
    );
    const client = makeClient(fetch);
    const teams = await client.teams();
    expect(teams).toEqual([{ TeamId: 100000001, Active: true, Name: "Natus Vincere" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/Teams");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("test-subscription-key");
  });

  test("honours the xml format override on a parameterless endpoint", async () => {
    const { fetch, calls } = mockTransport(() => new Response("<Venues />", { status: 200 }));
    const client = makeClient(fetch);
    const venues: unknown = await client.venues("xml");
    expect(venues).toBe("<Venues />");
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/xml/Venues");
  });

  test("boxScore interpolates the gameid path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ Game: { GameId: 100000091 } }]));
    const client = makeClient(fetch);
    const scores = await client.boxScore(100000091);
    expect(scores[0]?.Game?.GameId).toBe(100000091);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/BoxScore/100000091");
  });

  test("boxScoresByDate interpolates the date path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    await expect(client.boxScoresByDate("2018-01-13")).resolves.toEqual([]);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/BoxScores/2018-01-13");
  });

  test("competitionFixturesLeagueDetails returns a single detail object", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { CompetitionId: 100000009, Name: "Major", Seasons: [] })
    );
    const client = makeClient(fetch);
    const detail = await client.competitionFixturesLeagueDetails(100000009);
    expect(detail.CompetitionId).toBe(100000009);
    expect(detail.Name).toBe("Major");
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/CompetitionDetails/100000009");
  });

  test("player returns a single player profile", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { PlayerId: 100000576, MatchName: "s1mple" })
    );
    const client = makeClient(fetch);
    const player = await client.player(100000576);
    expect(player.MatchName).toBe("s1mple");
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/Player/100000576");
  });

  test("membershipsByTeamActive and historical share the teamid parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ MembershipId: 1, TeamId: 100000001 }]));
    const client = makeClient(fetch);
    await client.membershipsByTeamActive(100000001);
    await client.membershipsByTeamHistorical(100000001);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/MembershipsByTeam/100000001");
    expect(calls[1]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/csgo/stats/json/HistoricalMembershipsByTeam/100000001"
    );
  });

  test("schedule, standings and seasonTeams reach their round/season paths", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    await client.schedule(100000138);
    await client.standings(100000138);
    await client.seasonTeams(100000023);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/Schedule/100000138");
    expect(calls[1]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/Standings/100000138");
    expect(calls[2]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/SeasonTeams/100000023");
  });

  test("sends the subscription key as a query parameter when configured", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch, { queryApiKey: "query-key" });
    await client.players();
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/Players?key=query-key");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, [{ AreaId: 1 }])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const areas = await client.areasCountries();
    expect(areas).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, [{ TeamId: 100000001 }])
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const teams = await client.teams();
    expect(teams).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a CsgoStatsApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { message: "Unauthorized" }));
    const client = makeClient(fetch);
    const err = await client.venues().catch((caught: unknown) => caught);
    expect(err instanceof CsgoStatsApiError).toBe(true);
    const apiError = err as CsgoStatsApiError;
    expect(apiError.status).toBe(401);
    expect((apiError.body as { message: string }).message).toBe("Unauthorized");
  });

  test("does not retry a non-retryable 404", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(404, { message: "not found" }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.player(1)).rejects.toBeInstanceOf(CsgoStatsApiError);
    expect(calls).toHaveLength(1);
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://azure-api.sportsdata.io/v3/csgo/stats", "/{format}/PlayersByTeam/{teamid}", {
      format: "json",
      teamid: "100000001",
    });
    expect(url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/PlayersByTeam/100000001");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://azure-api.sportsdata.io/v3/csgo/stats", "/{format}/Player/{playerid}", {
        format: "json",
        playerid: "../admin",
      })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/{format}/Teams", { format: "json" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://azure-api.sportsdata.io/v3/csgo/stats", "/{format}/BoxScore/{gameid}")).toThrow(
      "Missing required path parameter: format"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://azure-api.sportsdata.io/v3/csgo/stats", "/{format}/Teams", { format: "json" }, {
      q: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("teams handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ TeamId: 100000001 }]));
    const client = makeClient(fetch);
    const result = await callMcpTool("teams", {}, client);
    expect(result).toEqual([{ TeamId: 100000001 }]);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/Teams");
  });

  test("box_score handler forwards the gameid path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ Game: { GameId: 42 } }]));
    const client = makeClient(fetch);
    const result = await callMcpTool("box_score", { gameid: "42" }, client);
    expect(result).toEqual([{ Game: { GameId: 42 } }]);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/BoxScore/42");
  });

  test("players_by_team handler accepts a numeric team id and an xml format", async () => {
    const { fetch, calls } = mockTransport(() => new Response("<Players />", { status: 200 }));
    const client = makeClient(fetch);
    const result = await callMcpTool("players_by_team", { teamid: 100000001, format: "xml" }, client);
    expect(result).toBe("<Players />");
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/xml/PlayersByTeam/100000001");
  });

  test("games_by_date handler forwards the date path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ GameId: 7 }]));
    const client = makeClient(fetch);
    const result = await callMcpTool("games_by_date", { date: "2018-06-13" }, client);
    expect(result).toEqual([{ GameId: 7 }]);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/stats/json/GamesByDate/2018-06-13");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("box_score");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ gameid: "1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ gameid: "1" }).success).toBe(true);
    const teams = MCP_TOOLS_BY_NAME.get("teams");
    expect(teams?.inputSchema.safeParse({ format: "yaml" }).success).toBe(false);
    expect(teams?.inputSchema.safeParse({}).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(ep.method).toBe("GET");
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-sportsdata.io-csgo-v3-stats-1.0-openapi", "test"))).toBe(
      true
    );
  });
});
