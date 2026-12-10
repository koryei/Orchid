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
      "GET /{format}/DfsSlatesByDate/{date}",
      "GET /{format}/InjuredPlayers/{competition}",
      "GET /{format}/PlayerGameProjectionStatsByCompetition/{competition}/{date}",
      "GET /{format}/PlayerGameProjectionStatsByDate/{date}",
      "GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
      "GET /{format}/UpcomingDfsSlatesByCompetition/{competitionId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("dfsSlatesByDate builds the json path and decodes slates", async () => {
    const payload = [{ SlateID: 1, Operator: "DraftKings", NumberOfGames: 2 }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const slates = await client.dfsSlatesByDate("2020-02-18");
    expect(slates).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/soccer/projections/json/DfsSlatesByDate/2020-02-18"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("injuredPlayers sends the subscription key header and encodes competition", async () => {
    const payload = [{ PlayerId: 90026231, InjuryStatus: "Out" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, apiKey: "sub-key" });
    const players = await client.injuredPlayers("EPL/2020");
    expect(players).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/soccer/projections/json/InjuredPlayers/EPL%2F2020");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
  });

  test("apiKeyLocation query appends the key parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, apiKey: "k-123", apiKeyLocation: "query" });
    await client.upcomingDfsSlatesByCompetition("3");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("k-123");
    expect(url.pathname).toBe("/v3/soccer/projections/json/UpcomingDfsSlatesByCompetition/3");
  });

  test("per-call format switches the format segment and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.projectedPlayerGameStatsByDate("2017-02-27", { format: "xml" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/xml/PlayerGameProjectionStatsByDate/2017-02-27");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("projectedPlayerGameStatsByCompetition and ByPlayer compose both params", async () => {
    const { fetch, calls } = mockFetch(() => json([{ StatId: 7, IsGameOver: false }]));
    const client = new OrchidClient({ fetch });
    const byCompetition = await client.projectedPlayerGameStatsByCompetition("1", "2017-09-01");
    const byPlayer = await client.projectedPlayerGameStatsByPlayer("2017-09-01", "90026231");
    expect(byCompetition).toEqual([{ StatId: 7, IsGameOver: false }]);
    expect(byPlayer).toEqual([{ StatId: 7, IsGameOver: false }]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/soccer/projections/json/PlayerGameProjectionStatsByCompetition/1/2017-09-01"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/v3/soccer/projections/json/PlayerGameProjectionStatsByPlayer/2017-09-01/90026231"
    );
  });

  test("rejects empty path parameters", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.dfsSlatesByDate("")).rejects.toThrow("Missing required path parameter: date");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.dfsSlatesByDate("2020-02-18")).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.injuredPlayers("EPL").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.upcomingDfsSlatesByCompetition("3")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.dfsSlatesByDate("2020-02-18")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.dfsSlatesByDate("2020-02-18", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/json/DfsSlatesByDate/2020-02-18")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.dfsSlatesByDate("2020-02-18")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{format}/DfsSlatesByDate/{date}",
      "GET /{format}/InjuredPlayers/{competition}",
      "GET /{format}/PlayerGameProjectionStatsByCompetition/{competition}/{date}",
      "GET /{format}/PlayerGameProjectionStatsByDate/{date}",
      "GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
      "GET /{format}/UpcomingDfsSlatesByCompetition/{competitionId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("dfs_slates_by_date handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ SlateID: 5 }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "dfs_slates_by_date");
    if (!tool) {
      throw new Error("dfs_slates_by_date tool missing");
    }
    const result = await tool.handler({ date: "2020-02-18" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"SlateID\":5}]");
  });

  test("injured_players handler rejects invalid input and forwards valid input", async () => {
    const { fetch, calls } = mockFetch(() => json([{ PlayerId: 1 }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("injured_players", { competition: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("injured_players", { competition: "MLS" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/soccer/projections/json/InjuredPlayers/MLS"
    );
  });

  test("projected stats handlers forward every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("projected_player_game_stats_by_competition", {
      competition: "EPL",
      date: "2017-02-27",
    });
    await server.callTool("projected_player_game_stats_by_player", {
      date: "2017-02-27",
      playerId: "90026231",
      format: "xml",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/soccer/projections/json/PlayerGameProjectionStatsByCompetition/EPL/2017-02-27"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/v3/soccer/projections/xml/PlayerGameProjectionStatsByPlayer/2017-02-27/90026231"
    );
  });

  test("upcoming_dfs_slates_by_competition reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("upcoming_dfs_slates_by_competition", { competitionId: "3" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
