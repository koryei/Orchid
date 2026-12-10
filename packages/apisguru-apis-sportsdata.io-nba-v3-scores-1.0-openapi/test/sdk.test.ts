import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { gameFixture, teamFixture } from "./fixtures";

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
  test("covers every OpenAPI operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.path)).size).toBe(23);
    expect(SDK_ENDPOINTS.map((e) => e.path)).toContain(
      "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}"
    );
  });
});

describe("OrchidClient", () => {
  test("teamsActive hits /JSON/teams and decodes a JSON array", async () => {
    const { fetch, calls } = mockFetch(() => json([teamFixture]));
    const client = new OrchidClient({ fetch });
    const result = await client.teamsActive();
    expect(result).toEqual([teamFixture]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://azure-api.sportsdata.io/v3/nba/scores/JSON/teams");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded and the subscription key is sent as a header", async () => {
    const { fetch, calls } = mockFetch(() => json([gameFixture]));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const games = await client.gamesByDate({ date: "2015-JUL-31" });
    expect(games).toEqual([gameFixture]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nba/scores/JSON/GamesByDate/2015-JUL-31");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
  });

  test("multi-parameter paths and the format override are honoured", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, apiKeyQuery: "query-key" });
    await client.teamGameLogsBySeason({
      season: "2019POST",
      teamid: "8",
      numberofgames: "all",
      format: "XML",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/nba/scores/XML/TeamGameStatsBySeason/2019POST/8/all");
    expect(url.searchParams.get("key")).toBe("query-key");
  });

  test("a boolean payload decodes against the documented https server", async () => {
    const { fetch, calls } = mockFetch(() => json(true));
    const client = new OrchidClient({ fetch });
    await expect(client.areGamesInProgress()).resolves.toBe(true);
    expect(calls[0]?.url).toBe(
      "https://azure-api.sportsdata.io/v3/nba/scores/JSON/AreAnyGamesInProgress"
    );
  });

  test("a missing path parameter is rejected before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.playersByTeam({ team: "" })).rejects.toThrow("Missing path parameter: team");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.referees()).resolves.toEqual([]);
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
    await expect(client.news()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.currentSeason()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.depthCharts({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/{format}/teams", { format: "JSON" })).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(23);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("required path parameters are enforced by the strict schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Standings");
    if (!tool) {
      throw new Error("standings tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ season: "2019" }).success).toBe(true);
  });

  test("teams_active handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([teamFixture]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "teams_active");
    if (!tool) {
      throw new Error("teams_active tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([teamFixture]);
  });

  test("games_by_date handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("games_by_date", { date: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("games_by_date", { date: "2015-JUL-31" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
