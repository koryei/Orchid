import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike, type JsonValue } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolveFn: (value: T) => void = () => {
    throw new Error("deferred not initialised");
  };
  const promise = new Promise<T>((resolve) => {
    resolveFn = resolve;
  });
  return { promise, resolve: resolveFn };
}

function nested(depth: number): JsonValue {
  let value: JsonValue = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = [value];
  }
  return value;
}

describe("redteam: SSRF / origin override", () => {
  test("absolute path parameters cannot escape the configured origin", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/albums/{id}", { id: "//evil.test/steal" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/albums/{id}", { id: "https://evil.test" })).toThrow("Unsafe path parameter");
    const url = client.buildUrl("/albums/{id}", { id: "abc", redirect: "https://evil.test/x" });
    expect(url.origin).toBe("https://api.spotify.com");
    expect(url.searchParams.get("redirect")).toBe("https://evil.test/x");
  });

  test("non-http base URLs and embedded credentials are rejected", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/me")).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/me")).toThrow();
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@api.spotify.com/v1" }).buildUrl("/me")).toThrow(
      "Credentials in URL are not allowed"
    );
  });
});

describe("redteam: path traversal", () => {
  test("raw, percent-encoded and double-encoded traversal payloads are rejected", () => {
    const client = new OrchidClient();
    const payloads = ["../secret", "..%2fsecret", "%2e%2e%2fsecret", "%252e%252e%252fsecret", "..\\secret", "a/../../b"];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/albums/{id}", { id: payload })).toThrow("Unsafe path parameter");
    }
  });

  test("encoded slashes and control characters in path parameters are rejected", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/tracks/{id}", { id: "a%2Fb" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/tracks/{id}", { id: "a\u0000b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/tracks/{id}", { id: "a%0d%0aSet-Cookie:x" })).toThrow("Unsafe path parameter");
    expect(client.buildUrl("/tracks/{id}", { id: "3n3pCe86mcjK8kam47gBUn" }).pathname).toBe(
      "/v1/tracks/3n3pCe86mcjK8kam47gBUn"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ / constructor / prototype keys in JSON bodies are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const payloads = ['{"__proto__":{"polluted":true}}', '{"constructor":{"prototype":{"polluted":true}}}'];
    for (const payload of payloads) {
      await expect(client.saveTracksUser({}, JSON.parse(payload) as JsonValue)).rejects.toThrow("Unsafe JSON key");
    }
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP schemas reject prototype keys in query and body but keep them inert", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "save_tracks_user");
    if (!tool) {
      throw new Error("save_tracks_user tool missing");
    }
    const pollutedQuery = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(tool.inputSchema.safeParse({ query: pollutedQuery }).success).toBe(false);
    const pollutedBody = JSON.parse('{"body":{"constructor":{"prototype":{"admin":true}}}}') as unknown;
    expect(tool.inputSchema.safeParse(pollutedBody).success).toBe(false);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF / header injection", () => {
  test("CRLF and NUL in custom header values and auth tokens are rejected", async () => {
    const { fetch } = mockFetch(() => json({}));
    const headerClient = new OrchidClient({ fetch, headers: { "X-Test": "ok\r\nInjected: 1" } });
    await expect(headerClient.getAvailableMarkets()).rejects.toThrow("CRLF");
    const nulClient = new OrchidClient({ fetch, headers: { "X-Test": "ok\u0000bad" } });
    await expect(nulClient.getAvailableMarkets()).rejects.toThrow("CRLF");
    const tokenClient = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(tokenClient.getAvailableMarkets()).rejects.toThrow("CRLF");
  });

  test("invalid header names are rejected before the request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "Bad Name\r\nX-Injected": "1" } });
    await expect(client.getAvailableMarkets()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS / oversized payload / deep nesting", () => {
  test("deeply nested JSON bodies are rejected without stack overflow", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await expect(client.saveTracksUser({}, nested(5_000))).rejects.toThrow("nested too deeply");
    expect(calls).toHaveLength(0);
    await expect(client.saveTracksUser({}, nested(10))).resolves.toEqual({ ok: true });
  });

  test("oversized response bodies are rejected", async () => {
    const { fetch } = mockFetch(() => json({ blob: "x".repeat(4_096) }));
    const client = new OrchidClient({ fetch, maxResponseBytes: 128 });
    await expect(client.getAvailableMarkets()).rejects.toThrow("Response body exceeds");
  });

  test("MCP schemas bound nesting depth, query size and long strings", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "save_tracks_user");
    if (!tool) {
      throw new Error("save_tracks_user tool missing");
    }
    expect(tool.inputSchema.safeParse({ body: nested(5_000) }).success).toBe(false);
    const manyKeys: Record<string, string> = {};
    for (let i = 0; i < 500; i += 1) {
      manyKeys[`k${i}`] = "v";
    }
    expect(tool.inputSchema.safeParse({ query: manyKeys }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { q: "x".repeat(200_000) } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { q: "short" } }).success).toBe(true);
    const started = Date.now();
    tool.inputSchema.safeParse({ query: { q: "a".repeat(100_000) + "!" } });
    tool.inputSchema.safeParse({ body: nested(200) });
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("access tokens are redacted from error bodies and messages", async () => {
    const secret = "BQC-super-secret-token";
    const { fetch } = mockFetch(() => json({ error: { message: `invalid token ${secret}` } }, 401));
    const client = new OrchidClient({ fetch, accessToken: secret });
    const error = await client.getCurrentUsersProfile().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(JSON.stringify(error.body).includes(secret)).toBe(false);
      expect(error.message.includes(secret)).toBe(false);
    }
  });

  test("concurrent 401s share a single refresh and never replay the stale token", async () => {
    const gate = deferred<string>();
    let refreshCalls = 0;
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      return auth === "Bearer fresh-token" ? json({ ok: true }) : json({ error: { message: "expired" } }, 401);
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessToken: "stale-token",
      maxRetries: 0,
      refreshAccessToken: () => {
        refreshCalls += 1;
        return gate.promise;
      },
    });
    const pending = Promise.all([
      client.getAvailableMarkets(),
      client.getCurrentUsersProfile(),
      client.getUsersSavedTracks(),
    ]);
    await new Promise((resolve) => setTimeout(resolve, 10));
    gate.resolve("fresh-token");
    const results = await pending;
    expect(refreshCalls).toBe(1);
    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(seen.filter((value) => value === "Bearer stale-token")).toHaveLength(3);
    expect(seen.filter((value) => value === "Bearer fresh-token")).toHaveLength(3);
  });

  test("refresh failures surface a redacted ApiError", async () => {
    const secret = "secret-refresh-token";
    const { fetch } = mockFetch(() => json({ error: { message: "expired" } }, 401));
    const client = new OrchidClient({
      fetch,
      accessToken: secret,
      maxRetries: 0,
      refreshAccessToken: () => Promise.reject(new Error(`refresh rejected for ${secret}`)),
    });
    const error = await client.getCurrentUsersProfile().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message.includes(secret)).toBe(false);
    }
  });

  test("MCP tool errors never echo the bearer token", async () => {
    const secret = "BQD-mcp-secret";
    const { fetch } = mockFetch(() => json({ error: { message: `bad ${secret}` } }, 401));
    const server = createMcpServer(createClient({ fetch, accessToken: secret }));
    const result = await server.callTool("get_current_users_profile", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(secret)).toBe(false);
  });
});
