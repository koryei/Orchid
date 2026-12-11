import { describe, expect, test } from "bun:test";
import { OAuthError, OAuthTokenProvider, type FetchLike } from "../src/oauth";

interface Call {
  readonly url: string;
  readonly authorization: string | null;
  readonly body: string;
}

/** Deferred token endpoint: each call resolves only when the test releases it. */
function gatedFetch(): {
  fetch: FetchLike;
  calls: Call[];
  release(status?: number): void;
  pending(): number;
} {
  const calls: Call[] = [];
  const waiters: (() => void)[] = [];
  let open = false;
  const fetchImpl: FetchLike = async (input, init) => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      authorization: headers.get("Authorization"),
      body: String(init?.body ?? ""),
    });
    if (!open) {
      await new Promise<void>((resolve) => {
        waiters.push(resolve);
      });
    }
    const status = calls.length === 0 ? 500 : 200;
    return new Response(JSON.stringify({ access_token: `tok-${calls.length}`, expires_in: 3600 }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return {
    fetch: fetchImpl,
    calls,
    release() {
      open = true;
      while (waiters.length > 0) {
        waiters.pop()?.();
      }
    },
    pending: () => waiters.length,
  };
}

function provider(fetch: FetchLike, overrides: { skewMs?: number; now?: () => number } = {}): OAuthTokenProvider {
  return new OAuthTokenProvider({
    tokenUrl: "https://oauth.test/token",
    clientId: "client-id",
    clientSecret: "client-secret",
    fetch,
    skewMs: overrides.skewMs ?? 0,
    now: overrides.now,
  });
}

describe("oauth: single-flight refresh", () => {
  test("20 concurrent callers share exactly one refresh request", async () => {
    const gate = gatedFetch();
    const tokens = provider(gate.fetch);
    const pending = Array.from({ length: 20 }, () => tokens.getToken());
    await new Promise((resolve) => setTimeout(resolve, 10));
    gate.release();
    const results = await Promise.all(pending);
    expect(gate.calls).toHaveLength(1);
    expect(tokens.refreshes).toBe(1);
    expect(new Set(results)).toEqual(new Set(["tok-1"]));
  });

  test("a cached token is reused without any network call", async () => {
    const gate = gatedFetch();
    gate.release();
    const tokens = provider(gate.fetch);
    await tokens.getToken();
    await tokens.getToken();
    await tokens.getToken();
    expect(gate.calls).toHaveLength(1);
  });

  test("a token inside the skew window triggers a refresh", async () => {
    let clock = 0;
    const gate = gatedFetch();
    gate.release();
    const tokens = provider(gate.fetch, { skewMs: 5_000, now: () => clock });
    await tokens.getToken();
    clock = 3_600_000 - 1_000;
    await tokens.getToken();
    expect(gate.calls).toHaveLength(2);
  });

  test("invalidate forces the next caller to refresh", async () => {
    const gate = gatedFetch();
    gate.release();
    const tokens = provider(gate.fetch);
    await tokens.getToken();
    tokens.invalidate();
    expect(tokens.isExpired()).toBe(true);
    await tokens.getToken();
    expect(gate.calls).toHaveLength(2);
  });

  test("setToken seeds the cache without a request", async () => {
    const gate = gatedFetch();
    gate.release();
    const tokens = provider(gate.fetch, { now: () => 0 });
    tokens.setToken({ accessToken: "seeded", expiresAt: 3_600_000 });
    await expect(tokens.getToken()).resolves.toBe("seeded");
    expect(gate.calls).toHaveLength(0);
    expect(tokens.peek()?.accessToken).toBe("seeded");
  });

  test("sends client credentials as basic auth with a form body", async () => {
    const gate = gatedFetch();
    gate.release();
    const tokens = provider(gate.fetch);
    await tokens.getToken();
    expect(gate.calls[0]?.url).toBe("https://oauth.test/token");
    expect(gate.calls[0]?.authorization).toBe(`Basic ${btoa("client-id:client-secret")}`);
    expect(new URLSearchParams(gate.calls[0]?.body ?? "").get("grant_type")).toBe("client_credentials");
  });
});

describe("oauth: failure handling", () => {
  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        return new Response(JSON.stringify({ error: "invalid_client" }), { status: 401 });
      }
      return new Response(JSON.stringify({ access_token: "tok-ok", expires_in: 60 }), { status: 200 });
    };
    const tokens = provider(fetchImpl);
    const first = await tokens.getToken().catch((err: unknown) => err);
    expect(first instanceof OAuthError).toBe(true);
    if (first instanceof OAuthError) {
      expect(first.status).toBe(401);
    }
    await expect(tokens.getToken()).resolves.toBe("tok-ok");
    expect(attempts).toBe(2);
  });

  test("concurrent callers all observe the same rejection", async () => {
    const fetchImpl: FetchLike = async () => new Response("nope", { status: 500 });
    const tokens = provider(fetchImpl);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => tokens.getToken().catch((err: unknown) => err))
    );
    expect(results.every((entry) => entry instanceof OAuthError)).toBe(true);
    expect(tokens.refreshes).toBe(1);
  });

  test("a non-JSON token response is rejected", async () => {
    const fetchImpl: FetchLike = async () => new Response("<html>", { status: 200 });
    const tokens = provider(fetchImpl);
    const error = await tokens.getToken().catch((err: unknown) => err);
    expect(error instanceof OAuthError).toBe(true);
    if (error instanceof OAuthError) {
      expect(error.message).toContain("not valid JSON");
    }
  });

  test("a token response without access_token is rejected", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ expires_in: 60 }), { status: 200 });
    const tokens = provider(fetchImpl);
    const error = await tokens.getToken().catch((err: unknown) => err);
    expect(error instanceof OAuthError).toBe(true);
    if (error instanceof OAuthError) {
      expect(error.message).toContain("access_token");
    }
    expect(tokens.peek()).toBeNull();
  });

  test("defaults expires_in to one hour when omitted", async () => {
    let clock = 1_000;
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ access_token: "tok" }), { status: 200 });
    const tokens = provider(fetchImpl, { skewMs: 0, now: () => clock });
    await tokens.getToken();
    expect(tokens.peek()?.expiresAt).toBe(1_000 + 3_600_000);
    clock = 1_000 + 3_600_000 - 1;
    await tokens.getToken();
    expect(tokens.refreshes).toBe(1);
  });
});
