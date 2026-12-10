import { describe, expect, test } from "bun:test";
import {
  SDK_ENDPOINTS,
  SpotifyApiError,
  SpotifyClient,
  createClient,
  type FetchLike,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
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
  test("covers all 88 documented operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(88);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(88);
    expect(keys.has("GET /albums")).toBe(true);
    expect(keys.has("DELETE /me/tracks")).toBe(true);
    expect(keys.has("POST /users/{user_id}/playlists")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SpotifyClient", () => {
  test("getAlbum builds the URL, forwards market and sends auth", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "4aawyAB9vmqN3uQ7FjRGTy", name: "Global Warming" })
    );
    const client = new SpotifyClient({ fetch, token: "abc" });
    const album = (await client.getAlbum("4aawyAB9vmqN3uQ7FjRGTy", { market: "ES" })) as {
      name: string;
    };
    expect(album.name).toBe("Global Warming");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.spotify.com");
    expect(url.pathname).toBe("/v1/albums/4aawyAB9vmqN3uQ7FjRGTy");
    expect(url.searchParams.get("market")).toBe("ES");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("async token provider is awaited on every request", async () => {
    const { fetch, calls } = mockFetch(() => json({ markets: ["CA", "BR"] }));
    let issued = 0;
    const client = createClient({
      fetch,
      token: async () => {
        issued += 1;
        return `tok-${issued}`;
      },
    });
    await client.getAvailableMarkets();
    await client.getAvailableMarkets();
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer tok-1",
      "Bearer tok-2",
    ]);
  });

  test("path parameters are encoded and traversal is rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SpotifyClient({ fetch });
    await client.getUserProfile("smedjan");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/users/smedjan");
    await expect(client.getUserProfile("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getUserProfile("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/users/{user_id}", {})).toThrow("Missing required path parameter");
  });

  test("JSON bodies are serialized and raw bodies keep their content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ snapshot_id: "abc" }, 201));
    const client = new SpotifyClient({ fetch });
    await client.addPlaylistItems(
      "3cEYpjA9oz9GiPac4AsH4n",
      { position: 0 },
      { uris: ["spotify:track:4iV5W9uYEdYUVa79Axb7Rh"] }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      uris: ["spotify:track:4iV5W9uYEdYUVa79Axb7Rh"],
    });

    const imageCalls = mockFetch(() => new Response(null, { status: 202 }));
    const imageClient = new SpotifyClient({ fetch: imageCalls.fetch });
    await imageClient.uploadPlaylistCover("3cEYpjA9oz9GiPac4AsH4n", "/9j/2wCE");
    expect(imageCalls.calls[0]?.method).toBe("PUT");
    expect(imageCalls.calls[0]?.headers.get("Content-Type")).toBe("image/jpeg");
    expect(imageCalls.calls[0]?.body).toBe("/9j/2wCE");
  });

  test("204 responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new SpotifyClient({ fetch });
    await expect(client.pausePlayback({ device_id: "dev" })).resolves.toBeUndefined();
  });

  test("retries 429 honouring Retry-After and 503 before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json({ error: { status: 429 } }, 429, { "Retry-After": "0" });
      if (call === 2) return json({ error: { status: 503 } }, 503);
      return json({ items: [] });
    });
    const client = new SpotifyClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSavedTracks()).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(3);
  });

  test("exhausted retries surface SpotifyApiError and 4xx does not retry", async () => {
    const retryable = mockFetch(() => json({ error: { status: 503 } }, 503));
    const client = new SpotifyClient({ fetch: retryable.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCurrentUser().catch((err: unknown) => err);
    expect(error instanceof SpotifyApiError).toBe(true);
    if (error instanceof SpotifyApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { status: 503 } });
    }
    expect(retryable.calls).toHaveLength(2);

    const clientError = mockFetch(() => json({ error: { status: 404 } }, 404));
    const noRetry = new SpotifyClient({ fetch: clientError.fetch, maxRetries: 3 });
    await expect(noRetry.getTrack("missing")).rejects.toThrow("HTTP 404");
    expect(clientError.calls).toHaveLength(1);
  });

  test("rejects unsupported protocols and normalises the base path", () => {
    expect(() => new SpotifyClient({ baseUrl: "ftp://example.test" }).buildUrl("/me")).toThrow(
      "Unsupported protocol"
    );
    const client = new SpotifyClient({ baseUrl: "https://api.spotify.com/v1/" });
    expect(client.buildUrl("/me").toString()).toBe("https://api.spotify.com/v1/me");
  });

  test("forwards custom headers, rejects CRLF injection and honours abort", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new SpotifyClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getCurrentUser({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const injected = new SpotifyClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getCurrentUser()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_available_markets handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ markets: ["CA", "BR"] }));
    const tools = createMcpTools(new SpotifyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_available_markets");
    if (!tool) {
      throw new Error("get_available_markets tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"markets\":[\"CA\",\"BR\"]}");
  });

  test("get_an_album validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { status: 401 } }, 401));
    const server = createMcpServer(new SpotifyClient({ fetch, maxRetries: 0 }));
    const missing = await server.callTool("get_an_album", {});
    expect(missing.content[0]?.text).toContain("id");
    expect(calls).toHaveLength(0);

    const injected = await server.callTool("get_an_album", { id: "../secret" });
    expect(injected.content[0]?.text).toContain("plain identifier");
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("get_an_album", { id: "4aawyAB9vmqN3uQ7FjRGTy" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("search joins array types and get_recommendations requires a seed", async () => {
    const { fetch, calls } = mockFetch(() => json({ tracks: { items: [] } }));
    const server = createMcpServer(new SpotifyClient({ fetch }));
    await server.callTool("search", { q: "abacab", type: ["album", "track"] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("type")).toBe("album,track");

    const noSeed = await server.callTool("get_recommendations", {});
    expect(noSeed.content[0]?.text).toContain("seed");
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new SpotifyClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-spotify.com-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
