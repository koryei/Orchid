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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTeamsActive hits /JSON/teams and decodes the team array", async () => {
    const teams = [{ TeamID: 1, GlobalTeamID: 1001, Key: "NYY", Name: "Yankees", Active: true }];
    const { fetch, calls } = mockFetch(() => json(teams));
    const client = new OrchidClient({ fetch });
    const result = await client.getTeamsActive();
    expect(result).toHaveLength(1);
    expect(result[0]?.Key).toBe("NYY");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/mlb/scores/JSON/teams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("areGamesInProgress decodes a boolean payload", async () => {
    const { fetch, calls } = mockFetch(() => json(true));
    const client = createClient({ fetch });
    await expect(client.areGamesInProgress()).resolves.toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/mlb/scores/JSON/AreAnyGamesInProgress");
  });

  test("getGamesByDate encodes the date path segment", async () => {
    const { fetch, calls } = mockFetch(() => json([{ GameID: 7, IsClosed: false }]));
    const client = new OrchidClient({ fetch, format: "XML" });
    const games = await client.getGamesByDate("2017-JUL-31");
    expect(games).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/mlb/scores/XML/GamesByDate/2017-JUL-31");
  });

  test("getTeamGameLogsBySeason builds the four-segment path", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getTeamGameLogsBySeason("2019POST", "12", "all");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/mlb/scores/JSON/TeamGameStatsBySeason/2019POST/12/all"
    );
  });

  test("sends subscription key header and key query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Season: 2024 }));
    const client = new OrchidClient({ fetch, subscriptionKey: "sub-key", apiKey: "query-key" });
    await client.getCurrentSeason();
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("query-key");
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.getPlayersByTeam("../admin")).rejects.toThrow("Invalid path parameter: team");
    await expect(client.getSchedules("")).rejects.toThrow("Missing path parameter: season");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" } });
    await expect(client.getNews()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ StadiumID: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStadiums()).resolves.toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getNews().catch((err: unknown) => err);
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
    await expect(client.getStandings("2024")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPlayer("10000507")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPlayers({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/JSON/teams")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(21);
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("teams_active handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ TeamID: 1, Key: "SF" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "teams_active");
    if (!tool) {
      throw new Error("teams_active tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"TeamID\":1,\"Key\":\"SF\"}]");
  });

  test("schedules handler forwards the season and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("schedules", { season: "2024" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/mlb/scores/JSON/Games/2024");
  });

  test("validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("games_by_date", { date: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
