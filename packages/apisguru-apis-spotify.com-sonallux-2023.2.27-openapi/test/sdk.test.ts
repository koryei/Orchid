import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike, type Json } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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
    expect(SDK_ENDPOINTS).toHaveLength(89);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(89);
    expect(keys.has("GET /me/player/queue")).toBe(true);
    expect(keys.has("POST /me/player/queue")).toBe(true);
    expect(keys.has("PUT /playlists/{playlist_id}/images")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAnAlbum substitutes the path parameter and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "4aawyAB9vmqN3uQ7FjRGTy", name: "Album" }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const album = await client.getAnAlbum({ id: "4aawyAB9vmqN3uQ7FjRGTy", market: "SE" });
    expect(album).toEqual({ id: "4aawyAB9vmqN3uQ7FjRGTy", name: "Album" });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/albums/4aawyAB9vmqN3uQ7FjRGTy");
    expect(url.searchParams.get("market")).toBe("SE");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("saveTracksUser issues a PUT with a JSON body and query ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = createClient({ fetch });
    const result = await client.saveTracksUser({ ids: ["a", "b"] }, { ids: ["a", "b"] });
    expect(result).toEqual({ ok: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/v1/me/tracks");
    expect(url.searchParams.get("ids")).toBe("a,b");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ ids: ["a", "b"] }));
  });

  test("204 No Content resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result: Json = await client.pauseAUsersPlayback();
    expect(result).toBeUndefined();
  });

  test("uploadCustomPlaylistCover sends the base64 payload as image/jpeg", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.uploadCustomPlaylistCover({ playlist_id: "3cEYpjA9oz9GiPac4AsH4n" }, "/9j/4AAQSkZJRg==");
    expect(calls[0]?.headers.get("Content-Type")).toBe("image/jpeg");
    expect(calls[0]?.body).toBe("/9j/4AAQSkZJRg==");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/playlists/3cEYpjA9oz9GiPac4AsH4n/images");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { status: 429 } }, 429, { "Retry-After": "0" }) : json({ markets: ["SE"] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAvailableMarkets()).resolves.toEqual({ markets: ["SE"] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { status: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUsersSavedTracks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { status: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { status: 401, message: "bad token" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCurrentUsersProfile()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPlaylist({ playlist_id: "x" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAvailableMarkets({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/me")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient().buildUrl("/albums/{id}", { id: "../secret" })).toThrow("Unsafe path parameter");
    expect(() => new OrchidClient().buildUrl("/albums/{id}", {})).toThrow("Missing path parameter");
    const url = new OrchidClient().buildUrl("/me", { id: "https://evil.test/x" });
    expect(url.origin).toBe("https://api.spotify.com");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "ok\r\nInjected: 1" } });
    await expect(client.getAvailableMarkets()).rejects.toThrow("CRLF");
  });

  test("keeps prototype keys as plain query parameters", () => {
    const client = new OrchidClient();
    const params = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    const url = client.buildUrl("/me", params);
    expect(url.searchParams.get("__proto__")).toBe("polluted");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(89);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(89);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const getAlbum = MCP_TOOLS.find((tool) => tool.operationId === "get-an-album");
    expect(getAlbum?.inputSchema.safeParse({ id: "x" }).success).toBe(true);
    expect(getAlbum?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("get_available_markets handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ markets: ["SE", "US"] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_available_markets");
    if (!tool) {
      throw new Error("get_available_markets tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"markets":["SE","US"]}');
  });

  test("save_tracks_user handler forwards query and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ saved: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("save_tracks_user", {
      query: { ids: ["t1", "t2"] },
      body: { ids: ["t1", "t2"] },
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("ids")).toBe("t1,t2");
    expect(calls[0]?.body).toBe('{"ids":["t1","t2"]}');
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { status: 401 } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_an_album", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_an_album", { id: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(89);
  });
});
