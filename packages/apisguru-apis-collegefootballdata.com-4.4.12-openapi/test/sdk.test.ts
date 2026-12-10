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
  test("covers all 51 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(51);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(51);
    expect(keys).toContain("GET /games");
    expect(keys).toContain("GET /teams/matchup");
    expect(keys).toContain("GET /venues");
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getConferences hits /conferences and decodes the JSON array", async () => {
    const conferences = [{ id: 1, abbreviation: "SEC", name: "Southeastern Conference" }];
    const { fetch, calls } = mockFetch(() => json(conferences));
    const client = new OrchidClient({ fetch });
    const result = await client.getConferences();
    expect(result).toEqual(conferences);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.collegefootballdata.com/conferences");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the API key as a Bearer Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, apiKey: "secret-key" });
    await client.getVenues();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-key");
  });

  test("getGames forwards every query filter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getGames({ year: 2023, week: 3, team: "Alabama", seasonType: "postseason", id: 42 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/games");
    expect(url.searchParams.get("year")).toBe("2023");
    expect(url.searchParams.get("week")).toBe("3");
    expect(url.searchParams.get("team")).toBe("Alabama");
    expect(url.searchParams.get("seasonType")).toBe("postseason");
    expect(url.searchParams.get("id")).toBe("42");
  });

  test("boolean and numeric filters are stringified while undefined ones are dropped", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getTeamPPA({ year: 2022, excludeGarbageTime: true, team: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("year")).toBe("2022");
    expect(url.searchParams.get("excludeGarbageTime")).toBe("true");
    expect(url.searchParams.has("team")).toBe(false);
  });

  test("getTeamMatchup returns a single object payload", async () => {
    const matchup = { team1: "Alabama", team2: "Auburn", team1Wins: 50, team2Wins: 30, ties: 1 };
    const { fetch, calls } = mockFetch(() => json(matchup));
    const client = new OrchidClient({ fetch });
    const result = await client.getTeamMatchup({ team1: "Alabama", team2: "Auburn" });
    expect(result).toEqual(matchup);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/teams/matchup");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPlayTypes()).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStatCategories().catch((err: unknown) => err);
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
    await expect(client.getNFLTeams()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getNFLPositions()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTalent({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps protocol-relative paths same-origin", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/teams")).toThrow("Unsupported protocol");
    const other = new OrchidClient({ baseUrl: "https://example.test" });
    const url = other.buildUrl("//evil.test/teams");
    expect(url.origin).toBe("https://example.test");
    expect(url.hostname).toBe("example.test");
    expect(url.pathname).toBe("//evil.test/teams");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(51);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(51);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_conferences handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ id: 1, abbreviation: "SEC" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_conferences");
    if (!tool) {
      throw new Error("get_conferences tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"id":1,"abbreviation":"SEC"}]');
  });

  test("get_games handler validates required input and passes filters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_games", { week: 2 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_games", { year: 2023, week: 2 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("year")).toBe("2023");
    expect(url.searchParams.get("week")).toBe("2");
  });

  test("HTTP failures are reported as tool errors with the status code", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_venues", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(51);
  });
});
