import { describe, expect, test } from "bun:test";
import { DriveClient } from "../src/client";
import { OAuthError, OAuthTokenManager } from "../src/oauth";

interface TokenCall {
  readonly body: string;
  readonly authorization: string | null;
  readonly contentType: string | null;
}

function tokenServer(
  handler: (call: number, body: string) => { status: number; text: string; delayMs?: number }
): {
  fetch: (input: string, init?: RequestInit) => Promise<Response>;
  calls: TokenCall[];
} {
  const calls: TokenCall[] = [];
  const fetchImpl = async (_input: string, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({
      body,
      authorization: headers.get("Authorization"),
      contentType: headers.get("Content-Type"),
    });
    const reply = handler(calls.length, body);
    if (reply.delayMs) {
      await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
    }
    return new Response(reply.text, {
      status: reply.status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function tokenJson(token: string, expiresIn = 3600): string {
  return JSON.stringify({ access_token: token, expires_in: expiresIn, token_type: "Bearer" });
}

function manager(
  fetch: (input: string, init?: RequestInit) => Promise<Response>,
  overrides: Record<string, unknown> = {}
): OAuthTokenManager {
  return new OAuthTokenManager({
    clientId: "client-id.apps.googleusercontent.com",
    clientSecret: "client-secret",
    refreshToken: "refresh-token",
    tokenUrl: "https://oauth2.googleapis.com/token",
    fetch,
    expirySkewMs: 0,
    ...overrides,
  });
}

describe("oauth: single-flight refresh", () => {
  test("20 concurrent callers trigger exactly one token exchange", async () => {
    const server = tokenServer(() => ({ status: 200, text: tokenJson("ya29.shared"), delayMs: 10 }));
    const tokens = manager(server.fetch);
    const results = await Promise.all(Array.from({ length: 20 }, () => tokens.getToken()));
    expect(new Set(results).size).toBe(1);
    expect(results[0]).toBe("ya29.shared");
    expect(server.calls).toHaveLength(1);
    expect(tokens.exchanges).toBe(1);
  });

  test("cached tokens are reused without another exchange", async () => {
    const server = tokenServer(() => ({ status: 200, text: tokenJson("ya29.cached") }));
    const tokens = manager(server.fetch);
    expect(await tokens.getToken()).toBe("ya29.cached");
    expect(await tokens.getToken()).toBe("ya29.cached");
    expect(server.calls).toHaveLength(1);
    expect(tokens.peek()).toBe("ya29.cached");
  });

  test("regenerates the token once the cached one expires", async () => {
    let now = 0;
    const server = tokenServer((call) => ({ status: 200, text: tokenJson(`ya29.gen${call}`, 60) }));
    const tokens = manager(server.fetch, { now: () => now, expirySkewMs: 1_000 });
    expect(await tokens.getToken()).toBe("ya29.gen1");
    now = 30_000;
    expect(await tokens.getToken()).toBe("ya29.gen1");
    now = 60_000;
    expect(tokens.peek()).toBeNull();
    expect(await tokens.getToken()).toBe("ya29.gen2");
    expect(server.calls).toHaveLength(2);
  });

  test("invalidate forces the next caller to refresh", async () => {
    const server = tokenServer((call) => ({ status: 200, text: tokenJson(`ya29.v${call}`) }));
    const tokens = manager(server.fetch);
    await tokens.getToken();
    tokens.invalidate();
    expect(tokens.peek()).toBeNull();
    expect(await tokens.getToken()).toBe("ya29.v2");
  });
});

describe("oauth: race safety", () => {
  test("a failed exchange is shared, then a later call retries", async () => {
    const server = tokenServer((call) =>
      call === 1
        ? { status: 400, text: JSON.stringify({ error: "invalid_grant" }), delayMs: 5 }
        : { status: 200, text: tokenJson("ya29.after") }
    );
    const tokens = manager(server.fetch);
    const failures = await Promise.all(
      Array.from({ length: 5 }, () => tokens.getToken().catch((error: unknown) => error))
    );
    expect(failures.every((entry) => entry instanceof OAuthError)).toBe(true);
    expect(server.calls).toHaveLength(1);
    expect(tokens.refreshing).toBe(false);
    expect(await tokens.getToken()).toBe("ya29.after");
    expect(server.calls).toHaveLength(2);
  });

  test("a refresh after invalidation during flight does not reuse the stale token", async () => {
    const server = tokenServer((call) => ({ status: 200, text: tokenJson(`ya29.round${call}`), delayMs: 5 }));
    const tokens = manager(server.fetch);
    const first = tokens.getToken();
    tokens.invalidate();
    const second = tokens.getToken();
    const [a, b] = await Promise.all([first, second]);
    expect(a).toBe("ya29.round1");
    expect(b).toBe("ya29.round1");
    expect(server.calls).toHaveLength(1);
  });

  test("a hanging token endpoint is aborted by the timeout", async () => {
    const server = tokenServer(() => ({ status: 200, text: tokenJson("late"), delayMs: 200 }));
    const tokens = manager(
      async (_input, init) => {
        const signal = init?.signal;
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(resolve, 200);
          signal?.addEventListener("abort", () => {
            clearTimeout(timer);
            reject(new Error("aborted"));
          });
        });
        return new Response(tokenJson("late"), { status: 200 });
      },
      { timeoutMs: 10 }
    );
    const error = await tokens.getToken().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.calls).toHaveLength(0);
  });
});

describe("oauth: request shape and errors", () => {
  test("sends the refresh_token grant with basic auth and form encoding", async () => {
    const server = tokenServer(() => ({ status: 200, text: tokenJson("ya29.shape") }));
    const tokens = manager(server.fetch, { scope: "https://www.googleapis.com/auth/drive" });
    await tokens.getToken();
    const call = server.calls[0];
    expect(call?.contentType).toBe("application/x-www-form-urlencoded");
    expect(call?.authorization?.startsWith("Basic ")).toBe(true);
    const params = new URLSearchParams(call?.body);
    expect(params.get("grant_type")).toBe("refresh_token");
    expect(params.get("refresh_token")).toBe("refresh-token");
    expect(params.get("client_id")).toBe("client-id.apps.googleusercontent.com");
  });

  test("rejects malformed token JSON and missing access tokens", async () => {
    const malformed = tokenServer(() => ({ status: 200, text: "{not-json" }));
    await expect(manager(malformed.fetch).getToken()).rejects.toThrow("Malformed token response");
    const missing = tokenServer(() => ({ status: 200, text: JSON.stringify({ expires_in: 10 }) }));
    await expect(manager(missing.fetch).getToken()).rejects.toThrow("missing access_token");
  });

  test("rejects an insecure token endpoint", () => {
    expect(() => manager(async () => new Response("{}"), { tokenUrl: "file:///etc/passwd" })).toThrow(
      "Unsupported token endpoint protocol"
    );
    expect(() => manager(async () => new Response("{}"), { tokenUrl: "https://u:p@oauth2.googleapis.com/token" })).toThrow(
      "userinfo is not allowed"
    );
  });

  test("the SDK attaches the managed token and refreshes it after a 401", async () => {
    const server = tokenServer((call) => ({ status: 200, text: tokenJson(`ya29.drive${call}`) }));
    const tokens = manager(server.fetch);
    let status = 401;
    const seen: (string | null)[] = [];
    const client = new DriveClient({
      tokenProvider: tokens,
      maxRetries: 0,
      fetch: async (_input, init) => {
        seen.push(new Headers(init?.headers).get("Authorization"));
        const current = status;
        status = 200;
        return new Response(JSON.stringify({ ok: current === 200 }), { status: current });
      },
    });
    const first = await client.aboutGet().catch(() => null);
    expect(first).toBeNull();
    expect(seen[0]).toBe("Bearer ya29.drive1");
    await expect(client.aboutGet()).resolves.toEqual({ ok: true });
    expect(seen[1]).toBe("Bearer ya29.drive2");
    expect(server.calls).toHaveLength(2);
  });
});
