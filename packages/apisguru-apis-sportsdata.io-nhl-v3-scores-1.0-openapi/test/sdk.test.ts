import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("GET /{format}/teams");
    expect(keys).toContain("GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}");
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("activeTeams hits /{format}/teams and decodes a JSON array", async () => {
    const teams = [{ TeamID: 1, GlobalTeamID: 1001, Active: true, Key: "SJ" }];
    const { fetch, calls } = mockFetch(() => json(teams));
    const client = new OrchidClient({ fetch });
    await expect(client.activeTeams()).resolves.toEqual(teams);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/nhl/scores/JSON/teams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the subscription key header and honours a custom format", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, apiKey: "sub-key" });
    await client.teamsAll({ format: "XML" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/nhl/scores/XML/AllTeams");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
  });

  test("can send the key as the query parameter instead of a header", async () => {
    const { fetch, calls } = mockFetch(() => json(true));
    const client = new OrchidClient({ fetch, apiKey: "query-key", authMode: "query" });
    await expect(client.areGamesInProgress()).resolves.toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nhl/scores/JSON/AreAnyGamesInProgress");
    expect(url.searchParams.get("key")).toBe("query-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
  });

  test("encodes multi-segment path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.teamGameLogsBySeason({ season: "2020", teamid: "8", numberofgames: "all" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/nhl/scores/JSON/TeamGameStatsBySeason/2020/8/all"
    );
  });

  test("encodes unsafe path characters instead of injecting segments", async () => {
    expect(fillPath("/{format}/Players/{team}", { format: "JSON", team: "../admin" })).toBe(
      "/JSON/Players/..%2Fadmin"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ NewsID: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.news()).resolves.toEqual([{ NewsID: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.stadiums().catch((err: unknown) => err);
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
    await expect(client.currentSeason()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.standings({ season: "2020" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.playersByTeam({ team: "SJ" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/JSON/teams")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://azure-api.sportsdata.io/v3/nhl/scores" }).buildUrl(
        "https://evil.test/steal"
      )
    ).toThrow("URL origin mismatch");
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
    const { fetch } = mockFetch(() => json([{ TeamID: 2, GlobalTeamID: 1002, Active: true }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "teams_active");
    if (!tool) {
      throw new Error("teams_active tool missing");
    }
    const result = await tool.handler({ format: "JSON" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"TeamID":2,"GlobalTeamID":1002,"Active":true}]');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("games_by_date", { date: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("games_by_date", { date: "2018-JAN-31" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("scores_basic forwards path parameters to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json([{ GameID: 7, Season: 2020, SeasonType: 1 }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("scores_basic", { date: "2017-OCT-01" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/nhl/scores/JSON/ScoresBasic/2017-OCT-01");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
