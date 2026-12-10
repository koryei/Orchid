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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{format}/DepthCharts",
      "GET /{format}/DfsSlatesByDate/{date}",
      "GET /{format}/InjuredPlayers",
      "GET /{format}/PlayerGameProjectionStatsByDate/{date}",
      "GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
      "GET /{format}/PlayerSeasonProjectionStats/{season}",
      "GET /{format}/StartingLineupsByDate/{date}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("depthCharts fills the format path segment", async () => {
    const payload = [{ TeamID: 1, DepthCharts: [{ DepthChartID: 7, TeamID: 1, Position: "SP" }] }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const charts = await client.depthCharts();
    expect(charts).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/mlb/projections/JSON/DepthCharts");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("dfsSlatesByDate encodes the date and honours XML format", async () => {
    const { fetch, calls } = mockFetch(() => json([{ SlateID: 12, Operator: "DraftKings" }]));
    const client = createClient({ fetch });
    const slates = await client.dfsSlatesByDate("2017-JUL-31", "XML");
    expect(slates[0]?.SlateID).toBe(12);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/mlb/projections/XML/DfsSlatesByDate/2017-JUL-31"
    );
  });

  test("injuredPlayers sends the subscription key header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ PlayerID: 5, InjuryStatus: "Out" }]));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const players = await client.injuredPlayers();
    expect(players[0]?.PlayerID).toBe(5);
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
  });

  test("sends the subscription key as a query parameter when configured", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, apiKey: "query-key", apiKeyIn: "query" });
    await client.injuredPlayers();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("query-key");
  });

  test("projectedPlayerGameStatsByDate hits the date endpoint", async () => {
    const payload = [{ StatID: 1, IsGameOver: false, FantasyPoints: 12.5 }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const stats = await client.projectedPlayerGameStatsByDate("2017-SEP-01");
    expect(stats).toEqual(payload);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/mlb/projections/JSON/PlayerGameProjectionStatsByDate/2017-SEP-01"
    );
  });

  test("projectedPlayerGameStatsByPlayer encodes both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ StatID: 2, IsGameOver: true }]));
    const client = new OrchidClient({ fetch });
    await client.projectedPlayerGameStatsByPlayer("2017-SEP-01", 10000507);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/mlb/projections/JSON/PlayerGameProjectionStatsByPlayer/2017-SEP-01/10000507"
    );
  });

  test("projectedPlayerSeasonStats accepts a numeric season and custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json([{ StatID: 3, AverageDraftPosition: 21.4 }]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/v3/mlb/projections/" });
    const stats = await client.projectedPlayerSeasonStats(2018);
    expect(stats[0]?.StatID).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v3/mlb/projections/JSON/PlayerSeasonProjectionStats/2018");
  });

  test("startingLineupsByDate returns lineups for a date", async () => {
    const payload = [{ GameID: 9, Season: 2017, SeasonType: 1, AwayTeam: "BOS", HomeTeam: "NYY" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const lineups = await client.startingLineupsByDate("2017-JUL-31");
    expect(lineups).toEqual(payload);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/mlb/projections/JSON/StartingLineupsByDate/2017-JUL-31"
    );
  });

  test("rejects an unsupported format before any request", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.depthCharts("CSV" as "JSON")).rejects.toThrow("Unsupported format");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.injuredPlayers()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.injuredPlayers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.depthCharts()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text when a successful XML payload is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("<DepthCharts/>", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result: unknown = await client.depthCharts("XML");
    expect(result).toBe("<DepthCharts/>");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.injuredPlayers("JSON", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/JSON/DepthCharts")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.injuredPlayers()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("percent-encodes hostile path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.projectedPlayerGameStatsByPlayer("../etc/passwd", "1/2");
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/mlb/projections/JSON/PlayerGameProjectionStatsByPlayer/..%2Fetc%2Fpasswd/1%2F2"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{format}/DepthCharts",
      "GET /{format}/DfsSlatesByDate/{date}",
      "GET /{format}/InjuredPlayers",
      "GET /{format}/PlayerGameProjectionStatsByDate/{date}",
      "GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
      "GET /{format}/PlayerSeasonProjectionStats/{season}",
      "GET /{format}/StartingLineupsByDate/{date}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("mlb_depth_charts handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ TeamID: 1, DepthCharts: [] }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "mlb_depth_charts");
    if (!tool) {
      throw new Error("mlb_depth_charts tool missing");
    }
    const result = await tool.handler({ format: "JSON" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"TeamID\":1,\"DepthCharts\":[]}]");
  });

  test("mlb_starting_lineups_by_date validates input and forwards the date", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("mlb_starting_lineups_by_date", { date: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("mlb_starting_lineups_by_date", { date: "2017-JUL-31" });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.url.endsWith("/JSON/StartingLineupsByDate/2017-JUL-31")).toBe(true);
  });

  test("mlb_projected_player_game_stats_by_player forwards both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ StatID: 4, IsGameOver: false }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("mlb_projected_player_game_stats_by_player", {
      date: "2017-SEP-01",
      playerid: "10000507",
      format: "JSON",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.url.endsWith("/JSON/PlayerGameProjectionStatsByPlayer/2017-SEP-01/10000507")).toBe(
      true
    );
  });

  test("mlb_projected_player_season_stats handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("mlb_projected_player_season_stats", { season: "2017" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
