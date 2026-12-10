import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NbaStatsClient,
  SDK_ENDPOINTS,
  createClient,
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

const sampleTeam = {
  TeamID: 8,
  Key: "PHI",
  Name: "76ers",
  City: "Philadelphia",
  Active: true,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(30);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain("GET /{format}/teams");
    expect(keys).toContain("GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}");
    expect(keys).toContain("GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NbaStatsClient", () => {
  test("builds the format path and sends the subscription key header", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleTeam]));
    const client = new NbaStatsClient({ fetch, apiKey: "sub-key" });
    const teams = await client.teamsActive();
    expect(teams).toEqual([sampleTeam]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/nba/stats/JSON/teams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("honours the XML format and the query-string key location", async () => {
    const { fetch, calls } = mockFetch(() => new Response("<Team />", { status: 200 }));
    const client = createClient({ fetch, apiKey: "q-key", apiKeyLocation: "query" });
    const xml = await client.teamsAll("XML");
    expect(xml).toBe("<Team />");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nba/stats/XML/AllTeams");
    expect(url.searchParams.get("key")).toBe("q-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
  });

  test("fills every multi-parameter path", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new NbaStatsClient({ fetch });
    await client.playerGameLogsBySeason("2024POST", "20000571", "all");
    await client.teamGameLogsBySeason("2024", "8", "25");
    await client.boxScoresByDateDelta("2024-JAN-05", "2");
    await client.playerSeasonStatsByTeam("2024", "MIA");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v3/nba/stats/JSON/PlayerGameStatsBySeason/2024POST/20000571/all",
      "/v3/nba/stats/JSON/TeamGameStatsBySeason/2024/8/25",
      "/v3/nba/stats/JSON/BoxScoresDelta/2024-JAN-05/2",
      "/v3/nba/stats/JSON/PlayerSeasonStatsByTeam/2024/MIA",
    ]);
  });

  test("rejects invalid formats, traversal and unsupported protocols", async () => {
    const client = new NbaStatsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.standings("2024", "YAML" as unknown as "JSON")).rejects.toThrow("Invalid format");
    await expect(client.boxScore("../secrets")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/{format}/BoxScore/{gameid}", { format: "JSON" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => new NbaStatsClient({ baseUrl: "ftp://example.test" }).buildUrl("/JSON/teams")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new NbaStatsClient({ baseUrl: "https://example.test/v3/nba/stats/" }).buildUrl("/JSON/teams").toString()
    ).toBe("https://example.test/v3/nba/stats/JSON/teams");
  });

  test("retries 429 with Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new NbaStatsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.news()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NbaStatsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.currentSeason().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new NbaStatsClient({ fetch, maxRetries: 3 });
    await expect(client.standings("2024")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects CRLF header injection", async () => {
    const bad = new NbaStatsClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(bad.news()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("forwards the caller AbortSignal to fetch", async () => {
    const controller = new AbortController();
    const seenSignal: (AbortSignal | undefined)[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seenSignal.push(init?.signal ?? undefined);
      controller.abort();
      return Promise.reject(new Error("aborted"));
    };
    const client = new NbaStatsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.send("/{format}/Stadiums", {}, "JSON", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seenSignal[0]?.aborted).toBe(true);
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK call end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/teams") ? json([sampleTeam]) : json(true)
    );
    const server = createMcpServer(new NbaStatsClient({ fetch }));
    const teams = await server.callTool("teams_active", {});
    expect(teams.isError).toBeUndefined();
    expect(JSON.parse(teams.content[0]?.text ?? "null")).toEqual([sampleTeam]);
    const inProgress = await server.callTool("are_games_in_progress", { format: "XML" });
    expect(inProgress.content[0]?.text).toBe("true");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v3/nba/stats/XML/AreAnyGamesInProgress");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const tools = createMcpTools(new NbaStatsClient({ fetch, maxRetries: 0 }));
    const standings = tools.find((entry) => entry.name === "standings");
    if (!standings) {
      throw new Error("standings tool missing");
    }
    const invalid = await standings.handler({});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await standings.handler({ season: "2024" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(MCP_SERVER.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_SERVER.name).toBe("apisguru-apis-sportsdata.io-nba-v3-stats-1.0-openapi");
    expect(MCP_SERVER.version).toBe("1.0");
  });
});
