import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NhlProjectionsClient,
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
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{format}/DfsSlatesByDate/{date}",
      "GET /{format}/InjuredPlayers",
      "GET /{format}/PlayerGameProjectionStatsByDate/{date}",
      "GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
      "GET /{format}/StartingGoaltendersByDate/{date}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("NhlProjectionsClient", () => {
  test("injuredPlayers hits the JSON path and sends the subscription key header", async () => {
    const players = [{ PlayerID: 30000378, FirstName: "Connor", LastName: "McDavid" }];
    const { fetch, calls } = mockFetch(() => json(players));
    const client = new NhlProjectionsClient({ fetch, apiKey: "sub-key" });
    const result = await client.injuredPlayers();
    expect(result).toEqual(players);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/nhl/projections/JSON/InjuredPlayers"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("dfsSlatesByDate interpolates the date and returns raw text for XML", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response("<ArrayOfDfsSlate />", {
          status: 200,
          headers: { "Content-Type": "text/xml" },
        })
    );
    const client = createClient({ fetch });
    const body: string = await client.dfsSlatesByDate("2017-DEC-01", { format: "XML" });
    expect(body).toBe("<ArrayOfDfsSlate />");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/nhl/projections/XML/DfsSlatesByDate/2017-DEC-01"
    );
  });

  test("projectedPlayerGameStatsByPlayer encodes both path parameters", async () => {
    const projection = { StatID: 1, IsGameOver: false, Name: "Connor McDavid" };
    const { fetch, calls } = mockFetch(() => json(projection));
    const client = new NhlProjectionsClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.projectedPlayerGameStatsByPlayer("2018-JAN-31", 30000378);
    expect(result).toEqual(projection);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/api/JSON/PlayerGameProjectionStatsByPlayer/2018-JAN-31/30000378"
    );
  });

  test("projectedPlayerGameStatsByDate forwards the date path segment", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new NhlProjectionsClient({ fetch });
    const result = await client.projectedPlayerGameStatsByDate("2017-OCT-01");
    expect(result).toEqual([]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/nhl/projections/JSON/PlayerGameProjectionStatsByDate/2017-OCT-01"
    );
  });

  test("startingGoaltendersByDate places the key in the query when authMode is query", async () => {
    const goalies = [{ GameID: 1, Season: 2021, SeasonType: 1 }];
    const { fetch, calls } = mockFetch(() => json(goalies));
    const client = new NhlProjectionsClient({ fetch, apiKey: "sub-key", authMode: "query" });
    const result = await client.startingGoaltendersByDate("2021-OCT-12");
    expect(result).toEqual(goalies);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("sub-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new NhlProjectionsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.injuredPlayers()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NhlProjectionsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.injuredPlayers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new NhlProjectionsClient({ fetch, maxRetries: 3 });
    await expect(client.injuredPlayers()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NhlProjectionsClient({ fetch, maxRetries: 0 });
    await expect(client.injuredPlayers()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NhlProjectionsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.injuredPlayers({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const client = new NhlProjectionsClient({ baseUrl: "https://example.test/api" });
    expect(() => client.buildUrl("/../secret")).toThrow("Path traversal blocked");
    const insecure = new NhlProjectionsClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/JSON/InjuredPlayers")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in custom headers", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new NhlProjectionsClient({
      fetch,
      headers: { "X-Trace": "ok\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.injuredPlayers()).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("injured_players handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ PlayerID: 1 }]));
    const tools = createMcpTools(new NhlProjectionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "injured_players");
    if (!tool) {
      throw new Error("injured_players tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"PlayerID\":1}]");
  });

  test("dfs_slates_by_date validates input and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ SlateID: 7 }]));
    const server = createMcpServer(new NhlProjectionsClient({ fetch }));
    const invalid = await server.callTool("dfs_slates_by_date", { date: "" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("dfs_slates_by_date", { date: "2017-DEC-01" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("[{\"SlateID\":7}]");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/nhl/projections/JSON/DfsSlatesByDate/2017-DEC-01"
    );
  });

  test("projected_player_game_stats_by_player reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new NhlProjectionsClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("projected_player_game_stats_by_player", {
      date: "2018-JAN-31",
      playerid: 30000378,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("starting_goaltenders_by_date and projected stats by date are wired", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new NhlProjectionsClient({ fetch }));
    const goalies = await server.callTool("starting_goaltenders_by_date", { date: "2021-DEC-09" });
    expect(goalies.isError).toBeUndefined();
    const projections = await server.callTool("projected_player_game_stats_by_date", {
      date: "2017-OCT-01",
    });
    expect(projections.isError).toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("unknown tools return an error result while listTools covers all operations", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new NhlProjectionsClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
