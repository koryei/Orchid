import { describe, expect, test } from "bun:test";
import {
  ApiError,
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

const EXPECTED = [
  "GET /{format}/ActiveMemberships",
  "GET /{format}/Areas",
  "GET /{format}/CanceledMemberships",
  "GET /{format}/CompetitionDetails/{competition}",
  "GET /{format}/CompetitionHierarchy",
  "GET /{format}/Competitions",
  "GET /{format}/GamesByDate/{date}",
  "GET /{format}/HistoricalMemberships",
  "GET /{format}/HistoricalMembershipsByCompetition/{competition}",
  "GET /{format}/HistoricalMembershipsByTeam/{teamid}",
  "GET /{format}/MembershipsByCompetition/{competition}",
  "GET /{format}/MembershipsByTeam/{teamid}",
  "GET /{format}/Player/{playerid}",
  "GET /{format}/Players",
  "GET /{format}/PlayersByTeam/{teamid}",
  "GET /{format}/RecentlyChangedMemberships/{days}",
  "GET /{format}/Schedule/{roundid}",
  "GET /{format}/SeasonTeams/{seasonid}",
  "GET /{format}/Standings/{roundid}",
  "GET /{format}/TeamGameStatsByDate/{date}",
  "GET /{format}/TeamSeasonStats/{roundid}",
  "GET /{format}/Teams",
  "GET /{format}/UpcomingScheduleByPlayer/{playerid}",
  "GET /{format}/Venues",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(EXPECTED.length);
  });
});

describe("OrchidClient", () => {
  test("teams hits /json/Teams and sends the subscription key header", async () => {
    const teams = [{ TeamId: 516, GlobalTeamId: 516, Active: true, Name: "Arsenal", Key: "ARS" }];
    const { fetch, calls } = mockFetch(() => json(teams));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.teams();
    expect(result).toEqual(teams);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/soccer/scores/json/Teams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are substituted and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.competitionDetails("EPL and MLS");
    await client.gamesByDate("2017-02-27");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/soccer/scores/json/CompetitionDetails/EPL%20and%20MLS"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v3/soccer/scores/json/GamesByDate/2017-02-27");
  });

  test("format override, query key location and custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({
      fetch,
      apiKey: "query-key",
      keyLocation: "query",
      baseUrl: "https://example.test/api/",
      format: "json",
    });
    await client.venues({ format: "xml" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/xml/Venues");
    expect(url.searchParams.get("key")).toBe("query-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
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
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.players().catch((err: unknown) => err);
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
    await expect(client.schedule(1)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.venues()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.teams({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks SSRF, traversal and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "https://azure-api.sportsdata.io/v3/soccer/scores" });
    expect(() => client.buildUrl("/{format}/Teams", { format: "../../etc/passwd" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => client.buildUrl("/{format}/Teams", {})).toThrow("Missing path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/json/Teams")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(client.teams()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("teams handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ TeamId: 516, Name: "Arsenal" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "teams");
    if (!tool) {
      throw new Error("teams tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"TeamId\":516,\"Name\":\"Arsenal\"}]");
  });

  test("games_by_date validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("games_by_date", { date: "27-02-2017" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("games_by_date", { date: "2017-02-27" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("format is forwarded from the tool input to the request", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("standings", { roundid: 3, format: "xml" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/soccer/scores/xml/Standings/3");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED.length);
  });
});
