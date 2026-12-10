import { describe, expect, test } from "bun:test";
import { ApiError, RawgClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const expectedEndpoints = [
  "GET /creator-roles",
  "GET /creators",
  "GET /creators/{id}",
  "GET /developers",
  "GET /developers/{id}",
  "GET /games",
  "GET /games/{game_pk}/additions",
  "GET /games/{game_pk}/development-team",
  "GET /games/{game_pk}/game-series",
  "GET /games/{game_pk}/parent-games",
  "GET /games/{game_pk}/screenshots",
  "GET /games/{game_pk}/stores",
  "GET /games/{id}",
  "GET /games/{id}/achievements",
  "GET /games/{id}/movies",
  "GET /games/{id}/reddit",
  "GET /games/{id}/suggested",
  "GET /games/{id}/twitch",
  "GET /games/{id}/youtube",
  "GET /genres",
  "GET /genres/{id}",
  "GET /platforms",
  "GET /platforms/lists/parents",
  "GET /platforms/{id}",
  "GET /publishers",
  "GET /publishers/{id}",
  "GET /stores",
  "GET /stores/{id}",
  "GET /tags",
  "GET /tags/{id}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(expectedEndpoints);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(expectedEndpoints.length);
  });
});

describe("RawgClient", () => {
  test("gamesList sends search and filter query params plus the API key", async () => {
    const payload = { count: 1, next: null, previous: null, results: [{ id: 1, name: "Witcher", rating: 4.5 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RawgClient({ fetch, apiKey: "secret-key" });
    const result = await client.gamesList({ search: "witcher", platforms: "4,5", page_size: 2 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.rawg.io");
    expect(url.pathname).toBe("/api/games");
    expect(url.searchParams.get("search")).toBe("witcher");
    expect(url.searchParams.get("platforms")).toBe("4,5");
    expect(url.searchParams.get("page_size")).toBe("2");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("gamesRead encodes the id segment and hits /games/{id}", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, name: "Doom", rating: 4 }));
    const client = createClient({ fetch });
    const game = await client.gamesRead("the-witcher-3");
    expect(game.name).toBe("Doom");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/games/the-witcher-3");
  });

  test("nested game endpoints build the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, next: null, previous: null, results: [] }));
    const client = new RawgClient({ fetch });
    await client.gamesScreenshotsList(3498, { ordering: "-id", page: 2 });
    await client.gamesDevelopmentTeamList(3498);
    await client.gamesParentGamesList(3498);
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/api/games/3498/screenshots",
      "/api/games/3498/development-team",
      "/api/games/3498/parent-games",
    ]);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.searchParams.get("ordering")).toBe("-id");
    expect(first.searchParams.get("page")).toBe("2");
  });

  test("platformsListsParentsList resolves before /platforms/{id}", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, next: null, previous: null, results: [] }));
    const client = new RawgClient({ fetch });
    await client.platformsListsParentsList({ ordering: "id" });
    await client.platformsRead(7);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/platforms/lists/parents",
      "/api/platforms/7",
    ]);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ detail: "throttled" }, 429, { "Retry-After": "0" })
        : json({ count: 0, next: null, previous: null, results: [] })
    );
    const client = new RawgClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.tagsList();
    expect(page.count).toBe(0);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "unavailable" }, 503));
    const client = new RawgClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.storesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "invalid key" }, 401));
    const client = new RawgClient({ fetch, maxRetries: 3 });
    await expect(client.genresList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RawgClient({ fetch, maxRetries: 0 });
    await expect(client.tagsRead(1)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RawgClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.creatorsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks SSRF via unsupported protocols and path traversal", () => {
    expect(() => new RawgClient({ baseUrl: "ftp://example.test" }).buildUrl("/games")).toThrow(
      "Unsupported protocol"
    );
    const client = new RawgClient();
    expect(() => client.gamesRead("../admin")).toThrow("Invalid path segment");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new RawgClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.tagsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(expectedEndpoints);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("games_read handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1, name: "Celeste", rating: 4.4 }));
    const tools = createMcpTools(new RawgClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "games_read");
    if (!tool) {
      throw new Error("games_read tool missing");
    }
    const result = await tool.handler({ id: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("Celeste");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/games/1");
  });

  test("games_list handler forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ count: 0, next: null, previous: null, results: [] }));
    const server = createMcpServer(new RawgClient({ fetch }));
    const result = await server.callTool("games_list", { search: "portal", tags: "31,7" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("search")).toBe("portal");
    expect(url.searchParams.get("tags")).toBe("31,7");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "invalid key" }, 401));
    const server = createMcpServer(new RawgClient({ fetch }));
    const invalid = await server.callTool("games_read", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("games_read", { id: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new RawgClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(expectedEndpoints.length);
    expect(server.name).toBe("apisguru-apis-rawg.io-v1.0-openapi");
  });
});
