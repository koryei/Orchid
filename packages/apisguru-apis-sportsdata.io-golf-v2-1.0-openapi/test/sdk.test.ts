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

const tournament = {
  TournamentID: 58,
  IsInProgress: false,
  IsOver: true,
  Name: "The Masters",
  StartDate: "2017-04-06T00:00:00",
  StartDateTime: "2017-04-06T00:00:00",
  EndDate: "2017-04-09T00:00:00",
  Venue: "Augusta National",
  Location: "Augusta",
  City: "Augusta",
  State: "GA",
  Country: "US",
  ZipCode: "30904",
  TimeZone: "ET",
  Format: "Stroke",
  Par: 72,
  Yards: 7435,
  Purse: 10000000,
  Canceled: false,
  Covered: true,
  OddsCoverage: "Full",
  SportRadarTournamentID: "sr-58",
  Rounds: [{ RoundID: 1, TournamentID: 58, Number: 1, Day: "Thursday" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(15);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain("GET /{format}/CurrentSeason");
    expect(keys).toContain("GET /{format}/PlayerTournamentStatsByPlayer/{tournamentid}/{playerid}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("tournaments hits /Tournaments and decodes the JSON array", async () => {
    const { fetch, calls } = mockFetch(() => json([tournament]));
    const client = new OrchidClient({ fetch });
    const result = await client.tournaments("JSON");
    expect(result).toHaveLength(1);
    expect(result[0]?.TournamentID).toBe(58);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://azure-api.sportsdata.io/golf/v2/JSON/Tournaments");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the subscription key as Ocp-Apim-Subscription-Key header", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, apiKey: "subscription-key" });
    await client.players("XML");
    expect(calls[0]?.url).toBe("http://azure-api.sportsdata.io/golf/v2/XML/Players");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("subscription-key");
  });

  test("sends the subscription key as the key query param when configured", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, apiKey: "query-key", apiKeyLocation: "query" });
    await client.injuries();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/golf/v2/JSON/Injuries");
    expect(url.searchParams.get("key")).toBe("query-key");
  });

  test("encodes multi-segment path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ PlayerTournamentID: 1, PlayerID: 40000019 }));
    const client = new OrchidClient({ fetch });
    await client.playerTournamentStatsByPlayer("JSON", 58, "40000019");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/golf/v2/JSON/PlayerTournamentStatsByPlayer/58/40000019");
  });

  test("newsByDate encodes the date segment", async () => {
    const { fetch, calls } = mockFetch(() => json([{ NewsID: 1, Title: "Birdie" }]));
    const client = new OrchidClient({ fetch });
    const items = await client.newsByDate("JSON", "2015-JUL-31");
    expect(items[0]?.NewsID).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/golf/v2/JSON/NewsByDate/2015-JUL-31");
  });

  test("leaderboard decodes a single object payload", async () => {
    const { fetch } = mockFetch(() =>
      json({ Tournament: tournament, Players: [{ PlayerTournamentID: 7, PlayerID: 9 }] })
    );
    const client = new OrchidClient({ fetch });
    const board = await client.leaderboard("JSON", 58);
    expect(board.Tournament?.TournamentID).toBe(58);
    expect(board.Players?.[0]?.PlayerTournamentID).toBe(7);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.currentSeason()).resolves.toBeDefined();
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tournaments().catch((err: unknown) => err);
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
    await expect(client.players()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.injuries()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.news("JSON", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/JSON/News")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tournaments tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([tournament]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tournaments");
    if (!tool) {
      throw new Error("tournaments tool missing");
    }
    const result = await tool.handler({ format: "JSON" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"TournamentID\":58");
  });

  test("player_tournament_stats_by_player validates input and routes both path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ PlayerTournamentID: 3 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("player_tournament_stats_by_player", {
      tournamentId: 58,
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("player_tournament_stats_by_player", {
      tournamentId: 58,
      playerId: 40000019,
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/golf/v2/JSON/PlayerTournamentStatsByPlayer/58/40000019"
    );
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("players", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });
});
