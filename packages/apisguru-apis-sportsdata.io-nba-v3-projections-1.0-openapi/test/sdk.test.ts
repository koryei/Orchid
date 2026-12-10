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
      "GET /{format}/PlayerSeasonProjectionStatsByPlayer/{season}/{playerid}",
      "GET /{format}/PlayerSeasonProjectionStatsByTeam/{season}/{team}",
      "GET /{format}/StartingLineupsByDate/{date}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("depthCharts decodes JSON and hits the JSON path with the API key", async () => {
    const payload = [{ TeamID: 1, DepthCharts: [{ DepthChartID: 7, Name: "Player One" }] }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const charts = await client.depthCharts();
    expect(charts).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nba/projections/JSON/DepthCharts");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("dfsSlatesByDate encodes the date segment and forwards the XML format", async () => {
    const { fetch, calls } = mockFetch(() => json([{ SlateID: 3 }]));
    const client = createClient({ fetch, format: "JSON" });
    const slates = await client.dfsSlatesByDate({ date: "2018-FEB-15", format: "XML" });
    expect(slates).toEqual([{ SlateID: 3 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nba/projections/XML/DfsSlatesByDate/2018-FEB-15");
  });

  test("injuredPlayers accepts a custom base URL and merges custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json([{ PlayerID: 20000571, InjuryStatus: "Out" }]));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/nba/",
      headers: { "Ocp-Apim-Subscription-Key": "abc" },
    });
    const players = await client.injuredPlayers();
    expect(players).toEqual([{ PlayerID: 20000571, InjuryStatus: "Out" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/nba/JSON/InjuredPlayers");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("abc");
  });

  test("playerGameProjectionStatsByDate and byPlayer build nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json([{ StatID: 1 }]));
    const client = new OrchidClient({ fetch });
    await client.playerGameProjectionStatsByDate({ date: "2015-JUL-31" });
    await client.playerGameProjectionStatsByPlayer({ date: "2015-JUL-31", playerid: "20000571" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/nba/projections/JSON/PlayerGameProjectionStatsByDate/2015-JUL-31"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/v3/nba/projections/JSON/PlayerGameProjectionStatsByPlayer/2015-JUL-31/20000571"
    );
  });

  test("season projection endpoints encode season, player and team", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.playerSeasonProjectionStats({ season: "2019" });
    await client.playerSeasonProjectionStatsByPlayer({ season: "2019", playerid: "20000571" });
    await client.playerSeasonProjectionStatsByTeam({ season: "2019", team: "MIA" });
    await client.startingLineupsByDate({ date: "2021-OCT-12" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v3/nba/projections/JSON/PlayerSeasonProjectionStats/2019",
      "/v3/nba/projections/JSON/PlayerSeasonProjectionStatsByPlayer/2019/20000571",
      "/v3/nba/projections/JSON/PlayerSeasonProjectionStatsByTeam/2019/MIA",
      "/v3/nba/projections/JSON/StartingLineupsByDate/2021-OCT-12",
    ]);
  });

  test("rejects empty path parameters before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    expect(() => client.dfsSlatesByDate({ date: "" })).toThrow("Missing required path parameter");
    expect(() => client.playerSeasonProjectionStatsByTeam({ season: "2019", team: ".." })).toThrow(
      "Invalid path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ PlayerID: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.injuredPlayers()).resolves.toEqual([{ PlayerID: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.depthCharts().catch((err: unknown) => err);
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
    await expect(client.injuredPlayers()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.depthCharts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.injuredPlayers({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/JSON/DepthCharts")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json([]));
    const unsafe = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(unsafe.depthCharts()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("depth_charts handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ TeamID: 2 }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "depth_charts");
    if (!tool) {
      throw new Error("depth_charts tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"TeamID\":2}]");
  });

  test("date tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("dfs_slates_by_date", { date: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("dfs_slates_by_date", { date: "2018-FEB-15" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("season and player tools route to their SDK methods", async () => {
    const { fetch, calls } = mockFetch(() => json({ StatID: 9 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const byTeam = await server.callTool("player_season_projection_stats_by_team", {
      season: "2019",
      team: "PHI",
    });
    expect(byTeam.isError).toBeUndefined();
    const byPlayer = await server.callTool("player_game_projection_stats_by_player", {
      date: "2015-JUL-31",
      playerid: "20000571",
      format: "XML",
    });
    expect(byPlayer.isError).toBeUndefined();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v3/nba/projections/JSON/PlayerSeasonProjectionStatsByTeam/2019/PHI",
      "/v3/nba/projections/XML/PlayerGameProjectionStatsByPlayer/2015-JUL-31/20000571",
    ]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
