import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(35);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain("GET /{format}/BoxScore/{gameid}");
    expect(keys).toContain("GET /{format}/UpcomingDfsSlatesByCompetition/{competitionId}");
    expect(OPERATIONS).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("teams() decodes a JSON array and defaults the format to json", async () => {
    const payload = [{ TeamId: 1, Name: "Arsenal", Key: "ARS" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const teams = await client.teams();
    expect(teams).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/soccer/stats/json/Teams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("boxScore() interpolates and encodes path parameters", async () => {
    const payload = { Game: { GameId: 702 }, Goals: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.boxScore({ format: "xml", id: "702" });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/soccer/stats/xml/BoxScore/702");
  });

  test("boxScoresDeltaByCompetition() fills every placeholder", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.boxScoresDeltaByCompetition({ competition: "EPL", date: "2017-02-27", minutes: "all" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/soccer/stats/json/BoxScoresDeltaByCompetition/EPL/2017-02-27/all"
    );
  });

  test("sends the subscription key header when an apiKey is configured", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, apiKey: "test-subscription-key" });
    await client.venues();
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("test-subscription-key");
  });

  test("honours a custom baseUrl and exposes call() by operationId", async () => {
    const { fetch, calls } = mockFetch(() => json([{ PlayerId: 90026231 }]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const players = await client.call<unknown[]>("PlayersByTeam", { teamid: "516" });
    expect(players).toEqual([{ PlayerId: 90026231 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/json/PlayersByTeam/516");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ AreaId: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.areas()).resolves.toEqual([{ AreaId: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.competitions().catch((err: unknown) => err);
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
    await expect(client.standings({ id: "1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.players()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.seasonTeams({ id: "1" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({});
    expect(() => client.buildUrl("/{format}/Player/{playerid}", { format: "json" })).toThrow(
      "Missing required path parameter: playerid"
    );
    expect(() => client.buildUrl("/{format}/Player/{playerid}", { format: "json", playerid: ".." })).toThrow(
      "Invalid path parameter playerid"
    );
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/{format}/Teams", { format: "json" })).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.teams()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(35);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(35);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("teams tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ TeamId: 3 }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "teams");
    if (!tool) {
      throw new Error("teams tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"TeamId\":3}]");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/soccer/stats/json/Teams");
  });

  test("box_score tool validates input and forwards path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Game: { GameId: 1274 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("box_score", { gameid: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("box_score", { gameid: "1274", format: "xml" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/soccer/stats/xml/BoxScore/1274");
  });

  test("player_season_stats_by_team tool rejects malformed dates and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const badRound = await server.callTool("player_season_stats", { roundid: "1", date: "27-02-2017" });
    expect(badRound.isError).toBe(true);
    const failure = await server.callTool("player_season_stats_by_team", { roundid: "1", team: "516" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(35);
  });
});
