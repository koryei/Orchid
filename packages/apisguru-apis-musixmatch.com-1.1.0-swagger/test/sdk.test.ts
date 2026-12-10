import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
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
  signal: AbortSignal | null | undefined;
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
      signal: init?.signal,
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

const albumPayload = {
  message: {
    header: { status_code: 200, execute_time: 0.012 },
    body: { album: { album_id: 1, album_name: "Demo Album", artist_name: "Demo Artist" } },
  },
};

const lyricsPayload = {
  message: {
    header: { status_code: 200, execute_time: 0.02 },
    body: { lyrics: { lyrics_id: 7, lyrics_body: "la la la", lyrics_language: "en" } },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /album.get");
    expect(keys).toContain("GET /track.search");
    expect(keys).toContain("GET /track.subtitle.get");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("albumGet decodes the message envelope and sends apikey plus query params", async () => {
    const { fetch, calls } = mockFetch(() => json(albumPayload));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.albumGet({ album_id: "12345", format: "json" });
    expect(result).toEqual(albumPayload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe(`${DEFAULT_BASE_URL}/album.get`);
    expect(url.searchParams.get("album_id")).toBe("12345");
    expect(url.searchParams.get("format")).toBe("json");
    expect(url.searchParams.get("apikey")).toBe("client-key");
  });

  test("trackSearch forwards optional numeric filters and omits undefined values", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: { body: { track_list: [] } } }));
    const client = createClient({ fetch, apiKey: "k" });
    await client.trackSearch({ q_track: "Hello", page: 2, page_size: 25, f_has_lyrics: 1 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/ws/1.1/track.search");
    expect(url.searchParams.get("q_track")).toBe("Hello");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("page_size")).toBe("25");
    expect(url.searchParams.get("f_has_lyrics")).toBe("1");
    expect(url.searchParams.has("q_artist")).toBe(false);
    expect(url.searchParams.has("quorum_factor")).toBe(false);
  });

  test("per-call apiKey overrides the client key and custom base URLs are honoured", async () => {
    const { fetch, calls } = mockFetch(() => json(lyricsPayload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/ws/1.1/", apiKey: "base" });
    await client.trackLyricsGet({ track_id: "99" }, { apiKey: "override" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/ws/1.1/track.lyrics.get");
    expect(url.searchParams.get("track_id")).toBe("99");
    expect(url.searchParams.get("apikey")).toBe("override");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(albumPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.albumGet({ album_id: "1" })).resolves.toEqual(albumPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.matcherTrackGet({ q_track: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid api key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.chartTracksGet({ country: "us" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.artistGet({ artist_id: "1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts in flight requests via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.trackGet({ track_id: "1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unknown endpoint paths and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/track.get")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/admin.secret")).toThrow("Unknown endpoint path");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(albumPayload));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.albumGet({ album_id: "1" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("required path parameters are enforced by the Zod schemas", () => {
    const required = ["album_get", "artist_get", "track_get", "track_lyrics_get", "track_snippet_get"];
    for (const name of required) {
      const tool = MCP_TOOLS.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
    const search = MCP_TOOLS.find((entry) => entry.name === "track_search");
    expect(search?.inputSchema.safeParse({}).success).toBe(true);
    expect(search?.inputSchema.safeParse({ page_size: 101 }).success).toBe(false);
  });

  test("album_get handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json(albumPayload));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "album_get");
    if (!tool) {
      throw new Error("album_get tool missing");
    }
    const result = await tool.handler({ album_id: "1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(albumPayload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/ws/1.1/album.get");
  });

  test("track_lyrics_get handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "invalid api key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("track_lyrics_get", { track_id: "42" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("invalid tool input is rejected before any HTTP call is made", async () => {
    const { fetch, calls } = mockFetch(() => json(albumPayload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("album_get", { album_id: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
    expect(server.name).toBe("apisguru-apis-musixmatch.com-1.1.0-swagger");
    expect(server.version).toBe("1.1.0");
  });
});
