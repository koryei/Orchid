import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PeerTubeClient,
  SDK_ENDPOINTS,
  assertSafeFilename,
  assertSafeHost,
  assertSafeKey,
  createClient,
  fillPath,
  pathParamCount,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, buildInputSchema, createMcpServer, createMcpTools, pathParamNames } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const TOKEN = {
  access_token: "at-1",
  token_type: "Bearer",
  expires_in: 100,
  refresh_token: "rt-1",
  refresh_token_expires_in: 200,
};

describe("SDK endpoint manifest", () => {
  test("lists every operation with a method, templated path and operation id", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(150);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toMatch(/^(GET|POST|PUT|DELETE|PATCH)$/);
      expect(entry.path.startsWith("/")).toBe(true);
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("covers representative PeerTube operations", () => {
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const key of [
      "GET /api/v1/config",
      "GET /api/v1/videos",
      "POST /api/v1/videos/upload",
      "PUT /api/v1/videos/upload-resumable",
      "DELETE /api/v1/videos/upload-resumable",
      "POST /api/v1/users/token",
      "GET /api/v1/oauth-clients/local",
      "GET /feeds/videos.{format}",
      "GET /static/webseed/{filename}",
      "PUT /api/v1/videos/{id}/rate",
    ]) {
      expect(keys.has(key)).toBe(true);
    }
  });

  test("path helpers count and fill template parameters", () => {
    expect(pathParamCount("/api/v1/videos/{id}/comments/{commentId}")).toBe(2);
    expect(pathParamCount("/api/v1/config")).toBe(0);
    expect(fillPath("/api/v1/videos/{id}", { id: "abc" })).toBe("/api/v1/videos/abc");
    expect(fillPath("/api/v1/accounts/{name}", { name: "user@example.org" })).toBe(
      "/api/v1/accounts/user%40example.org"
    );
    expect(() => fillPath("/api/v1/videos/{id}", {})).toThrow("Missing path parameter: id");
  });
});

describe("PeerTubeClient", () => {
  test("getConfig decodes JSON and sends Accept header to the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ serverVersion: "5.1.0" }));
    const client = new PeerTubeClient({ fetch });
    const config = await client.getConfig();
    expect(config.serverVersion).toBe("5.1.0");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://peertube2.cpy.re/api/v1/config");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getVideos forwards query parameters and keeps array values repeated", async () => {
    const { fetch, calls } = mockFetch(() => json({ total: 0, data: [] }));
    const client = createClient({ fetch });
    await client.getVideos({ count: 10, sort: "-publishedAt", tagsOneOf: ["a", "b"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/videos");
    expect(url.searchParams.get("count")).toBe("10");
    expect(url.searchParams.get("sort")).toBe("-publishedAt");
    expect(url.searchParams.getAll("tagsOneOf")).toEqual(["a", "b"]);
  });

  test("getVideo interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 3, name: "clip" }));
    const client = new PeerTubeClient({ fetch });
    const video = await client.getVideo("9c9de5e8-0a1e-484a-b099-e80766180a6d");
    expect(video.id).toBe(3);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/videos/9c9de5e8-0a1e-484a-b099-e80766180a6d");
  });

  test("request sends a JSON body and bearer token for mutating endpoints", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new PeerTubeClient({ fetch, token: "secret-token" });
    await client.rateVideo(7, "like");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/videos/7/rate");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ rating: "like" }));
  });

  test("getOAuthToken posts a form body and stores the access token", async () => {
    const { fetch, calls } = mockFetch(() => json(TOKEN));
    const client = new PeerTubeClient({ fetch });
    const result = await client.getOAuthToken({
      client_id: "cid",
      client_secret: "csecret",
      username: "me",
      password: "pw",
    });
    expect(result.access_token).toBe("at-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("grant_type")).toBe("password");
    expect(form.get("client_id")).toBe("cid");
    expect(form.get("username")).toBe("me");
    await client.getVideos({});
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer at-1");
    await client.revokeOAuthToken();
    expect(calls[2]?.headers.get("Authorization")).toBe("Bearer at-1");
  });

  test("multipart bodies are encoded with FormData", async () => {
    const { fetch, calls } = mockFetch(() => json({ video: { id: 1 } }));
    const client = new PeerTubeClient({ fetch });
    await client.request({
      method: "POST",
      path: "/api/v1/videos/upload",
      body: { kind: "multipart", value: { name: "clip", channelId: 2 } },
    });
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ serverVersion: "5.1.0" })
    );
    const client = new PeerTubeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getConfig()).resolves.toEqual({ serverVersion: "5.1.0" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new PeerTubeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getConfig().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "unauthorized" }, 401));
    const client = new PeerTubeClient({ fetch, maxRetries: 3 });
    await expect(client.getConfig()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PeerTubeClient({ fetch, maxRetries: 0 });
    await expect(client.getConfig()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PeerTubeClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getConfig({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new PeerTubeClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1/config")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new PeerTubeClient({ fetch, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(client.getConfig()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsafe path traversal filenames and hosts", () => {
    expect(() => assertSafeFilename("../../etc/passwd")).toThrow("Unsafe filename");
    expect(() => assertSafeFilename("a/b.mp4")).toThrow("Unsafe filename");
    expect(assertSafeFilename("clip.mp4")).toBe("clip.mp4");
    expect(() => assertSafeHost("@evil.test")).toThrow("Unsafe host");
    expect(() => assertSafeHost("")).toThrow("Host must not be empty");
    expect(() => assertSafeHost("evil.test/../x")).toThrow("Unsafe host");
    expect(assertSafeHost("peertube.example")).toBe("peertube.example");
    const client = new PeerTubeClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getStaticWebseedFile("../secret")).toThrow("Unsafe filename");
    expect(() => client.getStaticHlsFile("hls/master.m3u8")).toThrow("Unsafe filename");
  });

  test("guards against prototype pollution in query keys", () => {
    expect(() => assertSafeKey("__proto__")).toThrow("Unsafe object key");
    expect(() => assertSafeKey("constructor")).toThrow("Unsafe object key");
    expect(assertSafeKey("count")).toBe("count");
    const client = new PeerTubeClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/api/v1/videos", { ["__proto__"]: "x" })).toThrow("Unsafe object key");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("findEndpoint resolves a manifest entry", () => {
    expect(PeerTubeClient.findEndpoint("get", "/api/v1/config")?.operationId).toBe("getConfig");
    expect(PeerTubeClient.findEndpoint("GET", "/nope")).toBeUndefined();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("input schemas require every path parameter and allow query/body", () => {
    const entry = SDK_ENDPOINTS.find((item) => item.path === "/api/v1/videos/{id}/comments/{commentId}");
    if (!entry) {
      throw new Error("expected endpoint missing");
    }
    expect(pathParamNames(entry.path)).toEqual(["id", "commentId"]);
    const schema = buildInputSchema(entry);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ id: "1", commentId: "2" }).success).toBe(true);
    expect(schema.safeParse({ id: "1", commentId: "2", query: { count: 5 } }).success).toBe(true);
    expect(schema.safeParse({ id: "1", commentId: "2", query: { count: { nested: true } } }).success).toBe(false);
    expect(schema.safeParse({ id: "", commentId: "2" }).success).toBe(false);
  });

  test("a tool handler executes the SDK call against the mock server", async () => {
    const { fetch, calls } = mockFetch(() => json({ serverVersion: "5.1.0" }));
    const tools = createMcpTools(new PeerTubeClient({ fetch }));
    const tool = tools.find((entry) => entry.path === "/api/v1/config" && entry.method === "GET");
    if (!tool) {
      throw new Error("config tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ serverVersion: "5.1.0" }));
    expect(calls).toHaveLength(1);
  });

  test("a templated tool handler forwards path params, query and body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new PeerTubeClient({ fetch }));
    const result = await server.callTool("put_api_v1_videos_id_rate", {
      id: "42",
      query: { x: 1 },
      body: { rating: "like" },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/videos/42/rate");
    expect(url.searchParams.get("x")).toBe("1");
    expect(calls[0]?.body).toBe(JSON.stringify({ rating: "like" }));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "unauthorized" }, 401));
    const server = createMcpServer(new PeerTubeClient({ fetch }));
    const invalid = await server.callTool("get_api_v1_videos_id", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_api_v1_videos_id", { id: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new PeerTubeClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-cpy.re-peertube-5.1.0-openapi");
  });
});
