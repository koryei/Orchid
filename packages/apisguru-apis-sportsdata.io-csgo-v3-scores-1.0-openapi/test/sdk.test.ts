import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  resolvePath,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SPEC_ENDPOINTS = [
  "GET /{format}/ActiveMemberships",
  "GET /{format}/Areas",
  "GET /{format}/CompetitionDetails/{competitionid}",
  "GET /{format}/Competitions",
  "GET /{format}/GamesByDate/{date}",
  "GET /{format}/HistoricalMemberships",
  "GET /{format}/HistoricalMembershipsByTeam/{teamid}",
  "GET /{format}/MembershipsByTeam/{teamid}",
  "GET /{format}/Player/{playerid}",
  "GET /{format}/Players",
  "GET /{format}/PlayersByTeam/{teamid}",
  "GET /{format}/Schedule/{roundid}",
  "GET /{format}/SeasonTeams/{seasonid}",
  "GET /{format}/Standings/{roundid}",
  "GET /{format}/Teams",
  "GET /{format}/Venues",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(SPEC_ENDPOINTS);
    expect(new Set(keys).size).toBe(SPEC_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("resolvePath", () => {
  test("substitutes path parameters and keeps leftover parameters as query", () => {
    const resolved = resolvePath("/{format}/Player/{playerid}", { format: "json", playerid: "100000576" });
    expect(resolved.path).toBe("/json/Player/100000576");
    expect(resolved.query).toEqual({});
    expect(resolvePath("/{format}/Teams", { format: "json", extra: "1" }).query).toEqual({ extra: "1" });
  });

  test("rejects missing parameters and path traversal attempts", () => {
    expect(() => resolvePath("/{format}/Teams", {})).toThrow("Missing path parameter: format");
    expect(() => resolvePath("/{format}/Player/{playerid}", { format: "json", playerid: "../secrets" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("OrchidClient", () => {
  test("players hits /json/Players with the subscription key header", async () => {
    const players = [{ PlayerId: 100000576, FirstName: "Nikita", LastName: "Krivtsov" }];
    const { fetch, calls } = mockFetch(() => json(players));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    await expect(client.players()).resolves.toEqual(players);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/csgo/scores/json/Players");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
  });

  test("gamesByDate keeps the date segment and honours xml format with a query key", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, apiKey: "k", apiKeyIn: "query" });
    await client.gamesByDate("2018-01-13", "xml");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/csgo/scores/xml/GamesByDate/2018-01-13");
    expect(url.searchParams.get("key")).toBe("k");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
  });

  test("competitionFixturesLeagueDetails and standings decode payloads", async () => {
    const detail = { AreaId: 1, CompetitionId: 100000009, Name: "Major", Games: [] };
    const standings = [
      {
        Games: 3,
        Losses: 1,
        Points: 6,
        RoundId: 100000138,
        ScoreAgainst: 20,
        ScoreDifference: 4,
        ScoreFor: 24,
        StandingId: 1,
        TeamId: 12,
        Wins: 2,
      },
    ];
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/CompetitionDetails/100000009") ? json(detail) : json(standings)
    );
    const client = new OrchidClient({ fetch });
    await expect(client.competitionFixturesLeagueDetails("100000009")).resolves.toEqual(detail);
    await expect(client.standings("100000138")).resolves.toEqual(standings);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v3/csgo/scores/json/CompetitionDetails/100000009",
      "/v3/csgo/scores/json/Standings/100000138",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ VenueId: 1, Open: true }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.venues()).resolves.toEqual([{ VenueId: 1, Open: true }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.teams().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.areasCountries()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new OrchidClient({ fetch: broken.fetch, maxRetries: 0 }).seasonTeams("1")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal and rejects cross-origin base URLs", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.membershipsActive("json", { signal: controller.signal })).rejects.toThrow("aborted");

    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/json/Teams")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("players handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ PlayerId: 7 }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "players");
    if (!tool) {
      throw new Error("players tool missing");
    }
    const result = await tool.handler({ format: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"PlayerId":7}]');
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("player", { playerid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("player", { playerid: "100000576" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const server = MCP_SERVER;
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
