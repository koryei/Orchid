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

const samplePlayByPlay = {
  Plays: [
    {
      PlayID: 1,
      QuarterID: 1,
      Sequence: 1,
      QuarterName: "1",
      Type: "Rush",
      Description: "Handoff up the middle",
      Team: "WAS",
      Opponent: "PHI",
      Down: 1,
      Distance: 10,
      YardLine: 25,
      YardsGained: 4,
      PlayStats: [{ PlayStatID: 7, PlayID: 1, PlayerID: 99, Sequence: 1, RushingYards: 4 }],
    },
  ],
  Quarters: [{ QuarterID: 1, ScoreID: 1, Number: 1, Name: "1", HomeTeamScore: 7, AwayTeamScore: 0 }],
  Score: {
    ScoreID: 1,
    Season: 2015,
    SeasonType: 1,
    Week: 1,
    HomeTeam: "WAS",
    AwayTeam: "PHI",
    HomeScore: 7,
    AwayScore: 0,
    Attendance: 80000,
    HasStarted: true,
    IsInProgress: true,
    IsOver: false,
    IsOvertime: false,
    StadiumDetails: { StadiumID: 1, Name: "FedExField", Capacity: 82000 },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{format}/PlayByPlay/{season}/{week}/{hometeam}",
      "GET /{format}/PlayByPlayDelta/{season}/{week}/{minutes}",
      "GET /{format}/SimulatedPlayByPlay/{numberofplays}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("playByPlay renders path params and hits the documented URL", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePlayByPlay));
    const client = new OrchidClient({ fetch });
    const feed = await client.playByPlay({ season: "2015REG", week: "1", hometeam: "WAS" });
    expect(feed.Score?.HomeTeam).toBe("WAS");
    expect(feed.Plays?.[0]?.PlayStats?.[0]?.RushingYards).toBe(4);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/nfl/pbp/JSON/PlayByPlay/2015REG/1/WAS"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("playByPlay encodes path segments and honours the XML format", async () => {
    const { fetch, calls } = mockFetch(() => json(""));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.playByPlay({ season: "2015 POST", week: "2", hometeam: "SF", format: "XML" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/XML/PlayByPlay/2015%20POST/2/SF");
  });

  test("playByPlayDelta returns an array and forwards the minutes param", async () => {
    const { fetch, calls } = mockFetch(() => json([samplePlayByPlay, samplePlayByPlay]));
    const client = createClient({ fetch });
    const delta = await client.playByPlayDelta({ season: "2015REG", week: "3", minutes: "2" });
    expect(delta).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/nfl/pbp/JSON/PlayByPlayDelta/2015REG/3/2");
  });

  test("sends subscription key header and query key when configured", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, subscriptionKey: "sub-key", apiKey: "query-key" });
    await client.playByPlaySimulation({ numberofplays: "150" });
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nfl/pbp/JSON/SimulatedPlayByPlay/150");
    expect(url.searchParams.get("key")).toBe("query-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.playByPlaySimulation({ numberofplays: "0" })).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .playByPlay({ season: "2015REG", week: "1", hometeam: "WAS" })
      .catch((err: unknown) => err);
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
    await expect(client.playByPlayDelta({ season: "2015REG", week: "1", minutes: "1" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.playByPlaySimulation({ numberofplays: "1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.playByPlaySimulation({ numberofplays: "2" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/JSON/PlayByPlay/2015REG/1/WAS")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/{format}/PlayByPlay/{season}/{week}/{hometeam}", { format: "JSON" })).toThrow(
      "Missing path parameter: season"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /{format}/PlayByPlay/{season}/{week}/{hometeam}",
      "GET /{format}/PlayByPlayDelta/{season}/{week}/{minutes}",
      "GET /{format}/SimulatedPlayByPlay/{numberofplays}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("play_by_play handler executes the SDK call and serializes the payload", async () => {
    const { fetch } = mockFetch(() => json(samplePlayByPlay));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "play_by_play");
    if (!tool) {
      throw new Error("play_by_play tool missing");
    }
    const result = await tool.handler({ season: "2015REG", week: "1", hometeam: "WAS" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").Score.HomeTeam).toBe("WAS");
  });

  test("play_by_play_delta validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("play_by_play_delta", { season: "2015REG", week: "1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("play_by_play_delta", {
      season: "2015REG",
      week: "1",
      minutes: "1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("play_by_play_simulation returns simulated plays through the server", async () => {
    const { fetch, calls } = mockFetch(() => json([samplePlayByPlay]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("play_by_play_simulation", { numberofplays: "3" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/nfl/pbp/JSON/SimulatedPlayByPlay/3");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
