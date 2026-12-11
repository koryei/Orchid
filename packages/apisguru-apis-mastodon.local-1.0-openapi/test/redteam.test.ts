import { describe, expect, test } from "bun:test";
import { GuardError } from "../src/guards";
import { MastodonApiError, MastodonClient, buildQuery, withPath } from "../src/client";
import { TokenRefresher, type OAuthTokenSet } from "../src/auth";
import { createMastodonMcpTools } from "../src/mcp";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

const makeHarness = (payload: unknown = { ok: true }, status = 200) => {
  const calls: RecordedCall[] = [];
  const mockFetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  const client = new MastodonClient({
    baseUrl: "http://mastodon.local",
    accessToken: "super-secret-token",
    fetch: mockFetch as unknown as typeof fetch,
  });
  return { calls, client };
};

describe("redteam: SSRF / origin override", () => {
  test("absolute-URL path cannot retarget the request origin", async () => {
    const { calls, client } = makeHarness();
    expect(() => client.getAccount("//evil.example/steal")).toThrow(GuardError);
    expect(() => client.getAccount("http://evil.example/collect")).toThrow(GuardError);
    await expect(
      client.request("GET", "http://evil.example/collect")
    ).rejects.toBeInstanceOf(GuardError);
    expect(calls.length).toBe(0);
  });

  test("base URL with a hostile scheme or embedded credentials is refused", () => {
    expect(() => new MastodonClient({ baseUrl: "javascript:alert(1)" })).toThrow(GuardError);
    expect(() => new MastodonClient({ baseUrl: "file:///etc/passwd" })).toThrow(GuardError);
    expect(() => new MastodonClient({ baseUrl: "http://user:pw@mastodon.local" })).toThrow(GuardError);
    expect(() => new MastodonClient({ baseUrl: "not a url" })).toThrow(GuardError);
  });

  test("a sanitised base URL keeps only origin and path", () => {
    const client = new MastodonClient({ baseUrl: "https://mastodon.local/subpath///" });
    expect(client.baseUrl).toBe("https://mastodon.local/subpath");
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot, encoded dot-dot and encoded slashes are rejected", () => {
    expect(() => withPath("/api/v1/accounts/{id}", { id: "../../admin" })).toThrow(GuardError);
    expect(() => withPath("/api/v1/accounts/{id}", { id: "%2e%2e%2fadmin" })).toThrow(GuardError);
    expect(() => withPath("/api/v1/accounts/{id}", { id: "..%252fadmin" })).toThrow(GuardError);
    expect(() => withPath("/api/v1/accounts/{id}", { id: "a/b" })).toThrow(GuardError);
    expect(() => withPath("/api/v1/accounts/{id}", { id: "a\\b" })).toThrow(GuardError);
    expect(() => withPath("/api/v1/accounts/{id}", { id: "" })).toThrow(GuardError);
  });

  test("a traversal attempt never reaches fetch", async () => {
    const { calls, client } = makeHarness();
    expect(() => client.getAccount("../admin")).toThrow(GuardError);
    expect(() => client.getTagTimeline("%2e%2e")).toThrow(GuardError);
    expect(() => client.getAccount("..%2f..%2fadmin")).toThrow(GuardError);
    await expect(client.getStatus("ok-id")).resolves.toEqual({ ok: true });
    expect(calls.length).toBe(1);
  });

  test("benign path values stay URL encoded", () => {
    expect(withPath("/api/v1/accounts/{id}", { id: "abc def" })).toBe("/api/v1/accounts/abc%20def");
  });
});

describe("redteam: prototype pollution", () => {
  test("polluted body keys are refused before serialisation", async () => {
    const { calls, client } = makeHarness();
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    await expect(client.createStatus(polluted)).rejects.toBeInstanceOf(GuardError);
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"isAdmin":true}}}}') as Record<
      string,
      unknown
    >;
    await expect(client.createStatus(nested)).rejects.toBeInstanceOf(GuardError);
    expect(({} as Record<string, unknown>)["isAdmin"]).toBeUndefined();
    expect(calls.length).toBe(0);
  });

  test("polluted query keys are refused", () => {
    const pollutedQuery = JSON.parse('{"__proto__":"x","constructor":"y"}') as Record<
      string,
      string
    >;
    expect(() => buildQuery(pollutedQuery)).toThrow(GuardError);
  });

  test("MCP tool schema rejects a polluted body", async () => {
    const { client } = makeHarness();
    const tools = createMastodonMcpTools(() => client);
    const tool = tools.find((entry) => entry.name === "createStatus");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({
      body: JSON.parse('{"__proto__":{"x":1}}'),
    });
    expect(parsed?.success).toBe(false);
  });
});

describe("redteam: CRLF / header injection", () => {
  test("CRLF in header values is refused", async () => {
    const { calls, client } = makeHarness();
    await expect(
      client.createStatus({ status: "hi" }, { "Idempotency-Key": "ok\r\nX-Injected: 1" })
    ).rejects.toBeInstanceOf(GuardError);
    await expect(
      client.createStatus({ status: "hi" }, { "X-Trace": "a\nb" })
    ).rejects.toBeInstanceOf(GuardError);
    expect(calls.length).toBe(0);
  });

  test("host-override and malformed header names are refused", async () => {
    const { calls, client } = makeHarness();
    await expect(
      client.createStatus({ status: "hi" }, { Host: "evil.example" })
    ).rejects.toBeInstanceOf(GuardError);
    await expect(
      client.createStatus({ status: "hi" }, { "Bad Name": "v" })
    ).rejects.toBeInstanceOf(GuardError);
    expect(() => new MastodonClient({ headers: { "Content-Length": "0" } })).toThrow(GuardError);
    expect(calls.length).toBe(0);
  });

  test("CRLF in query values is refused", () => {
    expect(() => buildQuery({ q: "x\r\nSet-Cookie: a=b" })).toThrow(GuardError);
  });
});

describe("redteam: oversized and deeply nested payloads", () => {
  test("deeply nested and oversized MCP arguments are rejected quickly", async () => {
    const { client } = makeHarness();
    const tools = createMastodonMcpTools(() => client);
    const tool = tools.find((entry) => entry.name === "createStatus");
    const deep = JSON.parse(`${'{"a":'.repeat(60)}1${"}".repeat(60)}`) as Record<string, unknown>;
    expect(tool?.inputSchema.safeParse({ body: deep }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: "x".repeat(200_000) }).success).toBe(false);

    const started = performance.now();
    const hostile = `${"a".repeat(200_000)}!`;
    expect(tool?.inputSchema.safeParse({ body: hostile }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  test("path parameters are length bounded", async () => {
    const { calls, client } = makeHarness();
    expect(() => client.getAccount("a".repeat(5000))).toThrow(GuardError);
    await expect(client.getAccount("a".repeat(400))).resolves.toEqual({ ok: true });
    expect(calls.length).toBe(1);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("API errors never echo the bearer token", async () => {
    const { client } = makeHarness(
      { error: "invalid_token", error_description: "Bearer super-secret-token was rejected" },
      401
    );
    try {
      await client.verifyCredentials();
      throw new Error("expected failure");
    } catch (error) {
      expect(error instanceof MastodonApiError).toBe(true);
      const message = error instanceof Error ? error.message : "";
      expect(message).not.toContain("super-secret-token");
      expect(message).toContain("[redacted]");
    }
  });

  test("concurrent refreshes collapse into a single OAuth round trip", async () => {
    let refreshCalls = 0;
    const initial: OAuthTokenSet = { accessToken: "expired", refreshToken: "rt-1", expiresAt: 0 };
    const refresher = new TokenRefresher(initial, async () => {
      refreshCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { accessToken: "fresh", refreshToken: "rt-2", expiresAt: Date.now() + 60_000 };
    });
    const tokens = await Promise.all(
      Array.from({ length: 8 }, () => refresher.getAccessToken())
    );
    expect(refreshCalls).toBe(1);
    expect(tokens.every((token) => token === "fresh")).toBe(true);
    expect(refresher.refreshes).toBe(1);
  });

  test("failed refresh redacts the refresh token", async () => {
    const initial: OAuthTokenSet = { accessToken: "expired", refreshToken: "rt-secret", expiresAt: 0 };
    const refresher = new TokenRefresher(initial, async (refreshToken) => {
      throw new Error(`refresh rejected for ${refreshToken}`);
    });
    try {
      await refresher.getAccessToken();
      throw new Error("expected failure");
    } catch (error) {
      expect(error instanceof GuardError).toBe(true);
      const message = error instanceof Error ? error.message : "";
      expect(message).not.toContain("rt-secret");
    }
  });
});
