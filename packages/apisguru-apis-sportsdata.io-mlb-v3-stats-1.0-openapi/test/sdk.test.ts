import { describe, expect, it } from "bun:test";
import { z } from "zod";
import {
  ApiError,
  MCP_TOOLS,
  MlbStatsClient,
  SDK_ENDPOINTS,
  createMcpServer,
  type FetchLike,
} from "../src/index";

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
}

function mockFetch(
  respond: (captured: Captured, callIndex: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    const captured: Captured = { url, method: init?.method ?? "GET", headers };
    calls.push(captured);
    return respond(captured, calls.length - 1);
  };
  return { fetch: fetchFn, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const BASE = "https://azure-api.sportsdata.io/v3/mlb/stats";

describe("MLB v3 Stats SDK", () => {
  it("declares 100% of the OpenAPI operations in SDK_ENDPOINTS", () => {
    expect(SDK_ENDPOINTS.length).toBe(34);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "GET")).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).size).toBe(34);
    expect(SDK_ENDPOINTS[0]).toEqual({ method: "GET", path: "/{format}/AllTeams", operationId: "TeamsAll" });
  });

  it("fetches all teams from the JSON endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json([{ TeamID: 1, GlobalTeamID: 1001, Active: true, Key: "SF" }]));
    const client = new MlbStatsClient({ fetch });
    const teams = await client.teamsAll();
    expect(teams[0]?.Key).toBe("SF");
    expect(calls[0]?.url).toBe(`${BASE}/JSON/AllTeams`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.accept).toBe("application/json");
  });

  it("sends the subscription key header and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ GameID: 14620, GlobalGameID: 1, Season: 2017, SeasonType: 1, IsClosed: false, AwayTeamID: 2, HomeTeamID: 3 })
    );
    const client = new MlbStatsClient({ fetch, apiKey: "test-key" });
    const box = await client.boxScore("14620");
    expect(box.GameID).toBe(14620);
    expect(calls[0]?.url).toBe(`${BASE}/JSON/BoxScore/14620`);
    expect(calls[0]?.headers["ocp-apim-subscription-key"]).toBe("test-key");
  });

  it("passes the subscription key as a query parameter when configured", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new MlbStatsClient({ fetch, apiKey: "query-key", apiKeyIn: "query" });
    await client.playerSeasonStats("2018");
    expect(calls[0]?.url).toBe(`${BASE}/JSON/PlayerSeasonStats/2018?key=query-key`);
  });

  it("handles multi-parameter endpoints and XML format selection", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new MlbStatsClient({ fetch });
    await client.playerGameLogsBySeason("2019POST", "10001365", "all");
    await client.playerSeasonSplitStats("2018", "L", "XML");
    expect(calls[0]?.url).toBe(`${BASE}/JSON/PlayerGameStatsBySeason/2019POST/10001365/all`);
    expect(calls[1]?.url).toBe(`${BASE}/XML/PlayerSeasonSplitStats/2018/L`);
  });

  it("retries 429 responses honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_captured, index) =>
      index === 0 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Season: 2024, ApiSeason: "2024" })
    );
    const client = new MlbStatsClient({ fetch, baseDelayMs: 1 });
    const season = await client.currentSeason();
    expect(season.Season).toBe(2024);
    expect(calls.length).toBe(2);
  });

  it("retries 503 responses and raises ApiError on permanent failure", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new MlbStatsClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.stadiums()).rejects.toBeInstanceOf(ApiError);
    expect(calls.length).toBe(2);
  });

  it("rejects malformed JSON payloads", async () => {
    const { fetch } = mockFetch(() => new Response("{not json", { status: 200 }));
    const client = new MlbStatsClient({ fetch });
    await expect(client.news()).rejects.toBeInstanceOf(ApiError);
  });

  it("blocks path traversal in path parameters", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new MlbStatsClient({ fetch });
    await expect(client.playersByTeam("../admin")).rejects.toThrow(/Unsafe path parameter/);
  });

  it("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new MlbStatsClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.teamsActive()).rejects.toThrow(/CRLF/);
  });

  it("aborts a request when the caller signal fires", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new DOMException("Aborted", "AbortError")), 5);
        })
    );
    const controller = new AbortController();
    const client = new MlbStatsClient({ fetch, maxRetries: 0 });
    setTimeout(() => controller.abort(), 1);
    await expect(client.standings("2018", "JSON", { signal: controller.signal })).rejects.toThrow();
  });

  it("builds URLs for every declared endpoint without throwing", () => {
    const client = new MlbStatsClient({ baseUrl: BASE });
    for (const endpoint of SDK_ENDPOINTS) {
      const params: Record<string, string> = {};
      for (const name of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        params[String(name[1])] = "1";
      }
      const url = client.buildUrl(endpoint.path, params);
      expect(url.origin).toBe(new URL(BASE).origin);
      expect(url.pathname.startsWith("/v3/mlb/stats/")).toBe(true);
    }
  });
});

describe("MLB v3 Stats MCP server", () => {
  it("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.length).toBe(34);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("GET");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema).toBeInstanceOf(z.ZodObject);
      expect(tool.inputSchema.safeParse).toBeDefined();
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  it("enforces strict Zod input schemas", () => {
    const teamTool = MCP_TOOLS.find((tool) => tool.path === "/{format}/Players/{team}");
    expect(teamTool).toBeDefined();
    expect(teamTool?.inputSchema.safeParse({ team: "SF" }).success).toBe(true);
    expect(teamTool?.inputSchema.safeParse({ team: "SF", extra: 1 }).success).toBe(false);
    expect(teamTool?.inputSchema.safeParse({ team: "SF; DROP TABLE" }).success).toBe(false);

    const gameTool = MCP_TOOLS.find((tool) => tool.path === "/{format}/BoxScore/{gameid}");
    expect(gameTool?.inputSchema.safeParse({ gameid: 14620 }).success).toBe(false);
    expect(gameTool?.inputSchema.safeParse({ gameid: "14620" }).success).toBe(true);
  });

  it("runs a tool handler against the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => json([{ TeamID: 1, GlobalTeamID: 1001, Active: true }]));
    const server = createMcpServer(new MlbStatsClient({ fetch }));
    const result = await server.callTool("teams", { format: "JSON" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual([
      { TeamID: 1, GlobalTeamID: 1001, Active: true },
    ]);
    expect(calls[0]?.url).toBe(`${BASE}/JSON/teams`);
  });

  it("returns an error result for invalid tool input", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new MlbStatsClient({ fetch }));
    const result = await server.callTool("box_score", { gameid: "not-a-number" });
    expect(result.isError).toBe(true);
  });

  it("returns an error result for HTTP failures and unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 404));
    const server = createMcpServer(new MlbStatsClient({ fetch, maxRetries: 0 }));
    const failed = await server.callTool("news", {});
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text.startsWith("404:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  it("lists tools with descriptions and schemas", () => {
    const server = createMcpServer(new MlbStatsClient());
    const listed = server.listTools();
    expect(listed.length).toBe(34);
    expect(listed.every((entry) => entry.description.length > 10)).toBe(true);
  });
});
