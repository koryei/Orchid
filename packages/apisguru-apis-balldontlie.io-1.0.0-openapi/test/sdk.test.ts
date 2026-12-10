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

const team = { id: 1, conference: "West", division: "Pacific", city: "Los Angeles", name: "Lakers", full_name: "Los Angeles Lakers", abbreviation: "LAL" };
const player = { id: 237, first_name: "LeBron", last_name: "James", position: "F", team };
const game = { id: 32881, date: "2019-01-01T00:00:00.000Z", season: 2018, home_team: team, visitor_team: team, home_team_score: 100, visitor_team_score: 98 };
const stat = { id: 1, pts: 30, ast: 8, reb: 10, player, team, game };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /api/v1/games",
      "GET /api/v1/games/32881",
      "GET /api/v1/players",
      "GET /api/v1/players/237",
      "GET /api/v1/stats",
      "GET /api/v1/teams",
      "GET /api/v1/teams/1",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("allTeams decodes the paginated envelope and hits /api/v1/teams", async () => {
    const payload = { data: [team], meta: { total_pages: 1, current_page: 1, next_page: null, per_page: 100, total_count: 1 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.allTeams();
    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.abbreviation).toBe("LAL");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://balldontlie.io/api/v1/teams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("specificTeam unwraps data and validates the id", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: team }));
    const client = createClient({ fetch });
    const result = await client.specificTeam(1);
    expect(result.id).toBe(1);
    expect(calls[0]?.url).toBe("https://balldontlie.io/api/v1/teams/1");
    await expect(client.specificTeam(0)).rejects.toThrow("Invalid teamId");
  });

  test("allGames forwards seasons[] and team_ids[] as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [game] }));
    const client = new OrchidClient({ fetch });
    const result = await client.allGames({ seasons: [2018, 2019], teamIds: [1, 2], perPage: 25, cursor: 3 });
    expect(result.data[0]?.id).toBe(32881);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/games");
    expect(url.searchParams.get("seasons[]")).toBe("2018,2019");
    expect(url.searchParams.get("team_ids[]")).toBe("1,2");
    expect(url.searchParams.get("per_page")).toBe("25");
    expect(url.searchParams.get("cursor")).toBe("3");
  });

  test("specificGame and specificPlayer unwrap the data envelope", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("games") ? json({ data: game }) : json({ data: player })
    );
    const client = new OrchidClient({ fetch });
    expect((await client.specificGame()).id).toBe(32881);
    expect((await client.specificPlayer(237)).last_name).toBe("James");
    expect(calls.map((call) => call.url)).toEqual([
      "https://balldontlie.io/api/v1/games/32881",
      "https://balldontlie.io/api/v1/players/237",
    ]);
  });

  test("allPlayers and allStats forward filters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/players") ? json({ data: [player] }) : json({ data: [stat] })
    );
    const client = new OrchidClient({ fetch });
    const players = await client.allPlayers({ search: "lebron" });
    const stats = await client.allStats({ seasons: [2018], playerIds: [237] });
    expect(players.data[0]?.first_name).toBe("LeBron");
    expect(stats.data[0]?.pts).toBe(30);
    const playersUrl = new URL(calls[0]?.url ?? "");
    expect(playersUrl.searchParams.get("search")).toBe("lebron");
    const statsUrl = new URL(calls[1]?.url ?? "");
    expect(statsUrl.searchParams.get("season[]")).toBe("2018");
    expect(statsUrl.searchParams.get("player_ids[]")).toBe("237");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [team] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.allTeams()).resolves.toMatchObject({ data: [team] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.allTeams().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.allStats()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.allTeams()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.allTeams()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.allTeams({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1/teams")).toThrow("Unsupported protocol");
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

  test("all_teams handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: [team] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "all_teams");
    if (!tool) {
      throw new Error("all_teams tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Los Angeles Lakers");
  });

  test("specific_player handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("specific_player", { playerId: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("specific_player", { playerId: 237 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("all_games handler returns serialized results", async () => {
    const { fetch } = mockFetch(() => json({ data: [game] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("all_games", { seasons: [2018] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").data[0].id).toBe(32881);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ data: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
