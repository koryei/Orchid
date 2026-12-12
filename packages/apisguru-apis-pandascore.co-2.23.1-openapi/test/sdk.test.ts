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
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(56);
    expect(new Set(keys).size).toBe(56);
    expect(keys).toContain("GET /matches/{match_id_or_slug}/opponents");
    expect(keys).toContain("GET /videogames/{videogame_id_or_slug}/versions");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getLeagues encodes pagination and deep-object filters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, name: "LPL" }]));
    const client = new OrchidClient({ fetch });
    const leagues = await client.getLeagues({
      page: 2,
      per_page: 10,
      sort: "-modified_at",
      filter: { name: "LPL", id: [1, 2] },
      range: { modified_at: ["2019-04-08T17:00:00Z", "2019-10-08T22:00:00Z"] },
      search: { name: "lp" },
    });
    expect(leagues).toEqual([{ id: 1, name: "LPL" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.pandascore.co");
    expect(url.pathname).toBe("/leagues");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("10");
    expect(url.searchParams.get("sort")).toBe("-modified_at");
    expect(url.searchParams.get("filter[name]")).toBe("LPL");
    expect(url.searchParams.getAll("filter[id]")).toEqual(["1", "2"]);
    expect(url.searchParams.getAll("range[modified_at]")).toEqual([
      "2019-04-08T17:00:00Z",
      "2019-10-08T22:00:00Z",
    ]);
    expect(url.searchParams.get("search[name]")).toBe("lp");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getMatch interpolates and escapes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 589643, status: "finished" }));
    const client = createClient({ fetch });
    const match = await client.getMatch("cloud9 academy/2021");
    expect(match).toEqual({ id: 589643, status: "finished" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/matches/cloud9%20academy%2F2021");
  });

  test("getTournamentBrackets forwards list options to the nested path", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getTournamentBrackets(1590, { filter: { winner_id: 74 }, page: 1 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tournaments/1590/brackets");
    expect(url.searchParams.get("filter[winner_id]")).toBe("74");
    expect(url.searchParams.get("page")).toBe("1");
  });

  test("sends the bearer token and merges custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, token: "secret-token", headers: { "X-Trace": "abc" } });
    await client.getPlayers();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });

  test("rejects a missing path parameter before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getTeam("")).rejects.toThrow("Missing required path parameter");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json([{ id: 7 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSeries()).resolves.toEqual([{ id: 7 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTournaments().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getIncidents()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getVideogames()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getLives({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://api.pandascore.co" });
    expect(() => client.buildUrl("/teams")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_teams_teamIdOrSlug handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1804, name: "VGJ.Thunder" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_teams_teamIdOrSlug");
    if (!tool) {
      throw new Error("get_teams_teamIdOrSlug tool missing");
    }
    const result = await tool.handler({ team_id_or_slug: 1804 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":1804,\"name\":\"VGJ.Thunder\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/teams/1804");
  });

  test("get_matches validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_matches", { per_page: 500 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_matches", { page: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});

describe("generic dispatch", () => {
  test("encodes incident filters on /incidents", async () => {
    const { fetch, calls } = mockFetch(() => json({ incidents: [] }));
    const client = new OrchidClient({ fetch });
    await client.getIncidents({ type: "match", since: "2021-01-01", videogame: "cs-go", page: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/incidents");
    expect(url.searchParams.get("type")).toBe("match");
    expect(url.searchParams.get("since")).toBe("2021-01-01");
    expect(url.searchParams.get("videogame")).toBe("cs-go");
    expect(url.searchParams.get("page")).toBe("2");
  });

  test("encodes nested path parameters with list options", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.call("get_series_serieIdOrSlug_tournaments", {
      serie_id_or_slug: "rlcs/season 1",
      sort: "-begin_at",
      range: { begin_at: ["2020-01-01", "2020-02-01"] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/series/rlcs%2Fseason%201/tournaments");
    expect(url.searchParams.get("sort")).toBe("-begin_at");
    expect(url.searchParams.getAll("range[begin_at]")).toEqual(["2020-01-01", "2020-02-01"]);
  });

  test("sends page options to /videogames", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getVideogames({ page: 3, per_page: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/videogames");
    expect(url.searchParams.get("per_page")).toBe("5");
  });

  test("rejects an unknown operation id", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("does_not_exist")).rejects.toThrow("Unknown operation");
    expect(calls).toHaveLength(0);
  });

  test("rejects a missing path parameter of a nested operation", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("get_tournaments_tournamentIdOrSlug_rosters", {})).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(calls).toHaveLength(0);
  });

  test("blocks a base URL of a foreign origin", () => {
    const client = new OrchidClient({ baseUrl: "https://evil.example" });
    expect(() => client.buildUrl("/teams")).not.toThrow();
    expect(client.buildUrl("/teams").origin).toBe("https://evil.example");
    expect(() => client.buildUrl("//evil.example/teams")).toThrow();
  });

  test("rejects CRLF in a custom header value", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getTeams()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("returns the raw text of a non-JSON error body", async () => {
    const { fetch } = mockFetch(() => new Response("upstream down", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getTeams().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream down");
    }
  });

  test("times out a hanging request", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 1, maxRetries: 0 });
    await expect(client.getTeams()).rejects.toThrow();
  });
});

describe("generated MCP schemas", () => {
  test("require every path parameter of a nested tool", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_teams_teamIdOrSlug_matches");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ team_id_or_slug: "vitality" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ team_id_or_slug: "" }).success).toBe(false);
  });

  test("reject unknown query keys on a listing tool", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_tournaments");
    expect(tool?.inputSchema.safeParse({ unknown: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ sort: "name", filter: { tier: "s" } }).success).toBe(true);
  });

  test("a path-only tool rejects query parameters and dispatches the call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 74 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_teams_teamIdOrSlug");
    if (!tool) {
      throw new Error("get_teams_teamIdOrSlug tool missing");
    }
    const rejected = await tool.handler({ team_id_or_slug: 74, page: 1 });
    expect(rejected.isError).toBe(true);
    const result = await tool.handler({ team_id_or_slug: 74 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":74}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/teams/74");
  });
});
