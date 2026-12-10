import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const rawBody = init?.body;
    let body = "";
    if (typeof rawBody === "string") {
      body = rawBody;
    } else if (rawBody instanceof URLSearchParams) {
      body = rawBody.toString();
    } else if (rawBody instanceof FormData) {
      const parts: string[] = [];
      for (const [key, value] of rawBody.entries()) {
        parts.push(`${key}=${typeof value === "string" ? value : "[blob]"}`);
      }
      body = parts.join("&");
    }
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
    expect(SDK_ENDPOINTS).toHaveLength(59);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /me");
    expect(keys).toContain("POST /oauth2/token");
    expect(keys).toContain("PUT /tracks/{track_id}");
    expect(keys).toContain("GET /users/{user_id}/web-profiles");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getMe sends the OAuth header and decodes the user", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1, username: "me", kind: "user" }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const me = await client.getMe();
    expect(me.username).toBe("me");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.soundcloud.com/me");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("OAuth secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are interpolated and encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42, title: "song" }));
    const client = new OrchidClient({ fetch });
    await client.getTrack(42);
    expect(calls[0]?.url).toBe("https://api.soundcloud.com/tracks/42");
    expect(OrchidClient.fill("/users/{user_id}/followings/{following_id}", { user_id: 1, following_id: 2 })).toBe(
      "/users/1/followings/2"
    );
    expect(() => OrchidClient.fill("/tracks/{track_id}", {})).toThrow("Missing path parameter");
  });

  test("deepObject range filters and comma lists are serialised", async () => {
    const { fetch, calls } = mockFetch(() => json({ collection: [], next_href: null }));
    const client = createClient({ fetch, clientId: "client-key" });
    await client.searchTracks({
      q: "hello",
      bpm: { from: 123, to: 456 },
      created_at: { from: "2020-12-24 00:00:00", to: "2020-12-26 00:00:00" },
      access: ["playable", "preview"],
      limit: 10,
      linked_partitioning: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tracks");
    expect(url.searchParams.get("q")).toBe("hello");
    expect(url.searchParams.get("bpm[from]")).toBe("123");
    expect(url.searchParams.get("bpm[to]")).toBe("456");
    expect(url.searchParams.get("created_at[from]")).toBe("2020-12-24 00:00:00");
    expect(url.searchParams.get("access")).toBe("playable,preview");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("linked_partitioning")).toBe("true");
    expect(url.searchParams.get("client_id")).toBe("client-key");
  });

  test("exchangeToken posts a urlencoded body", async () => {
    const { fetch, calls } = mockFetch(() => json({ access_token: "tok", expires_in: 3600 }));
    const client = new OrchidClient({ fetch });
    const token = await client.exchangeToken({
      grant_type: "refresh_token",
      client_id: "cid",
      client_secret: "csecret",
      refresh_token: "refresh",
    });
    expect(token.access_token).toBe("tok");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toContain("grant_type=refresh_token");
    expect(calls[0]?.body).toContain("refresh_token=refresh");
  });

  test("uploadTrack sends multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7, kind: "track" }, 201));
    const client = new OrchidClient({ fetch });
    const track = await client.uploadTrack({
      "track[title]": "Test drum sample",
      "track[sharing]": "private",
      "track[streamable]": true,
    });
    expect(track.id).toBe(7);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.soundcloud.com/tracks");
    expect(calls[0]?.body).toContain("track[title]=Test drum sample");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: 429, message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMe()).resolves.toEqual({ id: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMe().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getMe()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMe()).rejects.toThrow("Malformed JSON response");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/me")).toThrow("Unsupported protocol");
    const good = new OrchidClient({ baseUrl: "https://example.test/api/" }).buildUrl("users", { q: "x y" });
    expect(good.origin).toBe("https://example.test");
    expect(good.pathname).toBe("/api/users");
    expect(good.searchParams.get("q")).toBe("x y");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getMe()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMe({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(59);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ __unexpected: true }).success).toBe(false);
    }
  });

  test("get_me handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: 1, username: "me" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_me");
    if (!tool) {
      throw new Error("get_me tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":1,\"username\":\"me\"}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_track", { track_id: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_track", { track_id: 5 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_playlist tool forwards the JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 9, kind: "playlist" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_playlist", {
      playlist: { title: "Test Auto-created Playlist", sharing: "private", tracks: [{ id: 219787221 }] },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      playlist: { title: "Test Auto-created Playlist", sharing: "private", tracks: [{ id: 219787221 }] },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(59);
  });
});
