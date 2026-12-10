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

const EXPECTED = [
  "GET /h5/arena/matches/{matchId}",
  "GET /h5/campaign/matches/{matchId}",
  "GET /h5/companies/{companyId}",
  "GET /h5/companies/{companyId}/commendations",
  "GET /h5/custom/matches/{matchId}",
  "GET /h5/customlocal/matches/{matchId}",
  "GET /h5/matches/{matchId}/events",
  "GET /h5/player-leaderboards/csr/{seasonId}/{playlistId}",
  "GET /h5/players/{player}/commendations",
  "GET /h5/players/{player}/matches",
  "GET /h5/servicerecords/arena",
  "GET /h5/servicerecords/campaign",
  "GET /h5/servicerecords/custom",
  "GET /h5/servicerecords/customlocal",
  "GET /h5/servicerecords/warzone",
  "GET /h5/warzone/matches/{matchId}",
  "GET /h5pc/custom/matches/{matchId}",
  "GET /h5pc/players/{player}/matches",
  "GET /h5pc/servicerecords/custom",
  "GET /hw2/matches/{matchId}",
  "GET /hw2/matches/{matchId}/events",
  "GET /hw2/player-leaderboards/csr/{seasonId}/{playlistId}",
  "GET /hw2/players/{player}/campaign-progress",
  "GET /hw2/players/{player}/matches",
  "GET /hw2/players/{player}/stats",
  "GET /hw2/players/{player}/stats/seasons/{seasonId}",
  "GET /hw2/playlist/{playlistId}/rating",
  "GET /hw2/xp",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(EXPECTED.length);
  });
});

describe("OrchidClient", () => {
  test("halo5MatchResultArena hits the templated path with the subscription key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ PlayerStats: [] }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.halo5MatchResultArena({ matchId: "abc 123" });
    expect(result).toEqual({ PlayerStats: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://www.haloapi.com/stats/h5/arena/matches/abc%20123");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("halo5PlayerMatchHistory forwards modes, start, count and include-times", async () => {
    const { fetch, calls } = mockFetch(() => json({ Start: 5, Count: 10, Results: [] }));
    const client = createClient({ fetch });
    await client.halo5PlayerMatchHistory({
      player: "Master Chief",
      modes: "arena,custom",
      start: 5,
      count: 10,
      includeTimes: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/stats/h5/players/Master%20Chief/matches");
    expect(url.searchParams.get("modes")).toBe("arena,custom");
    expect(url.searchParams.get("start")).toBe("5");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("include-times")).toBe("true");
  });

  test("service record and leaderboard operations send their required query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: [] }));
    const client = new OrchidClient({ fetch });
    await client.halo5ServiceRecordsArena({ players: "a,b", seasonId: "s1" });
    await client.haloWars2LeaderboardPlayerCsr({ seasonId: "s2", playlistId: "p3", count: 250 });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/stats/h5/servicerecords/arena");
    expect(first.searchParams.get("players")).toBe("a,b");
    expect(first.searchParams.get("seasonId")).toBe("s1");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/stats/hw2/player-leaderboards/csr/s2/p3");
    expect(second.searchParams.get("count")).toBe("250");
  });

  test("per-call apiKey overrides the client key and custom base URLs are honoured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/", apiKey: "client-key" });
    await client.haloWars2PlayerXps({ players: "zeta", apiKey: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/hw2/xp");
    expect(url.searchParams.get("players")).toBe("zeta");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("call-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.halo5Company({ companyId: "c1" })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.haloWars2MatchEvents({ matchId: "m1" }).catch((err: unknown) => err);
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
    await expect(client.halo5PlayerCommendations({ player: "p" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.halo5PcServiceRecordsCustom({ players: "a" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.haloWars2PlayerStatsSummary({ player: "p", signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols for cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/hw2/xp")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("matchId tool handlers execute the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ MatchId: "m-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "halowars2_match_result");
    if (!tool) {
      throw new Error("halowars2_match_result tool missing");
    }
    const result = await tool.handler({ matchId: "m-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"MatchId":"m-1"}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/stats/hw2/matches/m-1");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("halo5_player_match_history", { player: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("halo5_player_match_history", { player: "p" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED.length);
    expect(server.name).toBe("apisguru-apis-haloapi.com-stats-1.0-swagger");
  });
});
