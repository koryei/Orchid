import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /check",
      "GET /news",
      "POST /oauth/token",
      "GET /pve/info",
      "GET /pve/user/{username}",
      "GET /stats/id/{plateform}/{id}",
      "GET /stats/{plateform}/{username}",
      "GET /store",
      "GET /user/{plateform}/{username}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCheck hits /check and decodes the status payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.getCheck();
    expect(result).toEqual({ status: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://skynewz-api-fortnite.herokuapp.com/api/check");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getNews decodes nested news blocks", async () => {
    const payload = { br: { _type: "br", title: "BR", body: "body", image: "img" }, common: { title: "Common" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const news = await client.getNews();
    expect(news.br?.title).toBe("BR");
    expect(news.common?.title).toBe("Common");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/news");
  });

  test("getOauthToken posts a form-encoded body to /oauth/token", async () => {
    const { fetch, calls } = mockFetch(() => json({ access_toekn: "token-value", expiresIn: "3600" }));
    const client = new OrchidClient({ fetch, bearerToken: "seed" });
    const token = await client.getOauthToken({ email: "player@example.test", password: "secret-value" });
    expect(token.access_toekn).toBe("token-value");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer seed");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("email")).toBe("player@example.test");
    expect(form.get("password")).toBe("secret-value");
  });

  test("getPveInfo and getStore return raw JSON objects", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/store") ? json({ items: [] }) : json({ storm: "max" })));
    const client = new OrchidClient({ fetch });
    await expect(client.getPveInfo()).resolves.toEqual({ storm: "max" });
    await expect(client.getStore()).resolves.toEqual({ items: [] });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(["/api/pve/info", "/api/store"]);
  });

  test("getPveUserByUsername encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ command: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.getPveUserByUsername("space ninja");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/pve/user/space%20ninja");
  });

  test("getStatsById and getStatsByUsername build the documented paths", async () => {
    const stats = { info: { username: "Ninja", plateform: "pc", accountId: 1 }, lifetimeStats: { wins: 3 } };
    const { fetch, calls } = mockFetch(() => json(stats));
    const client = new OrchidClient({ fetch });
    const byId = await client.getStatsById({ plateform: "pc", id: "abc123" });
    const byName = await client.getStatsByUsername({ plateform: "ps4", username: "Ninja" });
    expect(byId.info?.username).toBe("Ninja");
    expect(byName.lifetimeStats?.wins).toBe(3);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/stats/id/pc/abc123",
      "/api/stats/ps4/Ninja",
    ]);
  });

  test("getUserByUsername decodes the user payload", async () => {
    const { fetch } = mockFetch(() => json({ displayName: "Ninja", id: "player-id" }));
    const client = new OrchidClient({ fetch });
    await expect(client.getUserByUsername({ plateform: "xb1", username: "Ninja" })).resolves.toEqual({
      displayName: "Ninja",
      id: "player-id",
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCheck()).resolves.toEqual({ status: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStore().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUserByUsername({ plateform: "pc", username: "nobody" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getNews()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCheck({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe base URLs and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/check")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(() => safe.buildUrl("/pve/user/{username}", { username: "../admin" })).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl("/pve/user/{username}", {})).toThrow("Missing required path parameter");
    expect(safe.buildUrl("/check").toString()).toBe("https://example.test/api/check");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("parameterless tools execute the SDK call", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/news") ? json({ br: { title: "BR" } }) : json({ status: true })));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const check = tools.find((entry) => entry.name === "get_check");
    const news = tools.find((entry) => entry.name === "get_news");
    if (!check || !news) {
      throw new Error("expected get_check and get_news tools");
    }
    await expect(check.handler({})).resolves.toEqual({ content: [{ type: "text", text: '{"status":true}' }] });
    const newsResult = await news.handler({});
    expect(newsResult.isError).toBeUndefined();
    expect(newsResult.content[0]?.text).toBe('{"br":{"title":"BR"}}');
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_stats_by_id", { plateform: "pc" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("post_oauth_token", { email: "a@b.test", password: "pw" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("every tool is reachable through the server dispatcher", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.name).toContain("skynewz-api-fortnite");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    const inputs: Record<string, unknown> = {
      get_check: {},
      get_news: {},
      post_oauth_token: { email: "a@b.test", password: "pw" },
      get_pve_info: {},
      get_pve_user: { username: "Ninja" },
      get_stats_by_id: { plateform: "pc", id: "1" },
      get_stats_by_username: { plateform: "pc", username: "Ninja" },
      get_store: {},
      get_user_by_username: { plateform: "pc", username: "Ninja" },
    };
    for (const tool of server.tools) {
      const result = await server.callTool(tool.name, inputs[tool.name]);
      expect(result.isError).toBeUndefined();
    }
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
