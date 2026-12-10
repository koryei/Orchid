import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Team,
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

describe("SDK endpoint manifest", () => {
  test("covers all 26 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /{format}/BoxScore/{gameid}");
    expect(keys).toContain("GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}");
    expect(keys).toContain("GET /{format}/teams");
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("teams fills the format segment and sends the subscription key header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ TeamID: 1, GlobalTeamID: 100, Active: true }]));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const teams = await client.teams();
    expect(teams).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/cbb/stats/JSON/teams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("box score encodes path parameters and honours a custom format", async () => {
    const { fetch, calls } = mockFetch(() => json({ Game: { GameID: 14620 } }));
    const client = createClient({ fetch, format: "XML", baseUrl: "https://example.test/v3/cbb/stats/" });
    const box = await client.boxScore({ gameid: "14620" });
    expect(box.Game?.GameID).toBe(14620);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v3/cbb/stats/XML/BoxScore/14620");
  });

  test("player game logs by season builds a four-segment path", async () => {
    const { fetch, calls } = mockFetch(() => json([{ StatID: 1, IsGameOver: true }]));
    const client = new OrchidClient({ fetch });
    const logs = await client.playerGameLogsBySeason({
      season: "2020",
      playerid: "60008094",
      numberofgames: "all",
    });
    expect(logs[0]?.StatID).toBe(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/cbb/stats/JSON/PlayerGameStatsBySeason/2020/60008094/all"
    );
  });

  test("areGamesInProgress decodes a boolean payload", async () => {
    const { fetch } = mockFetch(() => json(true));
    const client = new OrchidClient({ fetch });
    await expect(client.areGamesInProgress()).resolves.toBe(true);
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.playerDetailsByTeam({ team: "" })).rejects.toThrow("Missing path parameter: team");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const expected: Team[] = [{ TeamID: 1, GlobalTeamID: 1, Active: true }];
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(expected)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.teams()).resolves.toEqual(expected);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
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

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.currentSeason()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.teams({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/{format}/teams")).toThrow("Unsupported protocol");
  });

  test("sends the API key as a query parameter when configured", () => {
    const client = new OrchidClient({ apiKey: "q-key", apiKeyIn: "query" });
    const url = client.buildUrl("/{format}/teams");
    expect(url.searchParams.get("key")).toBe("q-key");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(26);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(26);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("teams handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json([{ TeamID: 7, Name: "Duke" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "teams");
    if (!tool) {
      throw new Error("teams tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"TeamID\":7,\"Name\":\"Duke\"}]");
    expect(calls[0]?.url.endsWith("/JSON/teams")).toBe(true);
  });

  test("box_score handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("box_score", { gameid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("box_score", { gameid: "14620" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("player_game_logs_by_season forwards every path segment", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("player_game_logs_by_season", {
      season: "2019POST",
      playerid: "60008094",
      numberofgames: "10",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v3/cbb/stats/JSON/PlayerGameStatsBySeason/2019POST/60008094/10"
    );
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
