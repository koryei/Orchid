import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type GameVariant,
  type MapVariant,
  type PagedResult,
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

const gameVariantPage: PagedResult<GameVariant> = {
  Results: [{ Name: "Slayer", AccessControl: 0, Stats: { BookmarkCount: 4, HasCallerBookmarked: false } }],
  Start: 0,
  Count: 1,
  ResultCount: 1,
  TotalCount: 1,
};

const mapVariantPage: PagedResult<MapVariant> = {
  Results: [{ Name: "Arena", AccessControl: 1, Banned: false }],
  Start: 0,
  Count: 1,
  ResultCount: 1,
  TotalCount: 1,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /h5/players/{player}/gamevariants",
      "GET /h5/players/{player}/gamevariants/{variant}",
      "GET /h5/players/{player}/mapvariants",
      "GET /h5/players/{player}/mapvariants/{variant}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPlayerGameVariants builds the path and forwards paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(gameVariantPage));
    const client = new OrchidClient({ fetch, apiKey: "secret" });
    const page = await client.listPlayerGameVariants("Master Chief", { start: 0, count: 10, order: "desc" });
    expect(page).toEqual(gameVariantPage);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.haloapi.com");
    expect(url.pathname).toBe("/ugc/h5/players/Master%20Chief/gamevariants");
    expect(url.searchParams.get("start")).toBe("0");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("order")).toBe("desc");
    expect(url.searchParams.get("subscription-key")).toBeNull();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret");
  });

  test("getPlayerGameVariant encodes both path parameters", async () => {
    const variant: GameVariant = { Name: "CTF", AccessControl: 0 };
    const { fetch, calls } = mockFetch(() => json(variant));
    const client = createClient({ fetch });
    const result = await client.getPlayerGameVariant("Spartan-117", "a1b2c3");
    expect(result).toEqual(variant);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/ugc/h5/players/Spartan-117/gamevariants/a1b2c3");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
  });

  test("listPlayerMapVariants supports query-parameter key placement", async () => {
    const { fetch, calls } = mockFetch(() => json(mapVariantPage));
    const client = new OrchidClient({ fetch, apiKey: "query-key", apiKeyLocation: "query" });
    const page = await client.listPlayerMapVariants("Arbiter", { count: 5, sort: "modified" });
    expect(page).toEqual(mapVariantPage);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ugc/h5/players/Arbiter/mapvariants");
    expect(url.searchParams.get("count")).toBe("5");
    expect(url.searchParams.get("sort")).toBe("modified");
    expect(url.searchParams.get("subscription-key")).toBe("query-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBeNull();
  });

  test("getPlayerMapVariant honours a per-call key override", async () => {
    const { fetch, calls } = mockFetch(() => json({ Name: "Valhalla" }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.getPlayerMapVariant("Chief", "m1", { apiKey: "call-key" });
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("call-key");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/ugc/h5/players/Chief/mapvariants/m1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(mapVariantPage)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPlayerMapVariants("Chief")).resolves.toEqual(mapVariantPage);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPlayerGameVariants("Chief").catch((err: unknown) => err);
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
    await expect(client.getPlayerGameVariant("Chief", "x1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPlayerMapVariants("Chief")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPlayerGameVariants("Chief", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("blocks path traversal and cross-origin base URLs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getPlayerMapVariant("../admin", "m1")).rejects.toThrow("Invalid path parameter");
    expect(calls).toHaveLength(0);
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/h5/players/a/mapvariants")
    ).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_player_game_variants handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(gameVariantPage));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_player_game_variants");
    if (!tool) {
      throw new Error("list_player_game_variants tool missing");
    }
    const result = await tool.handler({ player: "Chief", count: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(gameVariantPage));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("count")).toBe("3");
  });

  test("get_player_map_variant handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_player_map_variant", { player: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_player_map_variant", { player: "Chief", variant: "m1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("get_player_game_variant returns the decoded variant", async () => {
    const variant: GameVariant = { Name: "Oddball", ScoreToWin: 25 };
    const { fetch } = mockFetch(() => json(variant));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_player_game_variant", { player: "Chief", variant: "g1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(variant);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
