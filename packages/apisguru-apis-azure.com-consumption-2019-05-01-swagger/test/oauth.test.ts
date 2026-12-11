import { describe, expect, test } from "bun:test";
import { OAuthTokenProvider, clientWithToken, type FetchLike } from "../src/client";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the promise to reject");
}

describe("OAuth refresh races", () => {
  test("concurrent callers share a single in-flight refresh", async () => {
    let calls = 0;
    const provider = new OAuthTokenProvider({
      accessToken: "stale",
      refreshToken: "refresh-1",
      expiresInSec: 0,
      refresh: async () => {
        calls += 1;
        await sleep(20);
        return { accessToken: "fresh", expiresInSec: 3600 };
      },
    });
    const tokens = await Promise.all(Array.from({ length: 25 }, () => provider.getToken()));
    expect(calls).toBe(1);
    expect(provider.refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["fresh"]));
  });

  test("a later caller reuses the token refreshed by an earlier one", async () => {
    let calls = 0;
    const provider = new OAuthTokenProvider({
      accessToken: "stale",
      refreshToken: "refresh-1",
      expiresInSec: 0,
      refresh: async () => {
        calls += 1;
        return { accessToken: `fresh-${calls}`, expiresInSec: 3600 };
      },
    });
    expect(await provider.getToken()).toBe("fresh-1");
    expect(await provider.getToken()).toBe("fresh-1");
    expect(calls).toBe(1);
  });

  test("rotated refresh tokens are stored for the next refresh", async () => {
    const seen: string[] = [];
    const provider = new OAuthTokenProvider({
      accessToken: "stale",
      refreshToken: "refresh-1",
      expiresInSec: 0,
      refresh: async (refreshToken) => {
        seen.push(refreshToken);
        return { accessToken: `access-${seen.length}`, refreshToken: `refresh-${seen.length + 1}` };
      },
    });
    await provider.getToken();
    provider.expire();
    await provider.getToken();
    expect(seen).toEqual(["refresh-1", "refresh-2"]);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let calls = 0;
    const provider = new OAuthTokenProvider({
      accessToken: "stale",
      refreshToken: "refresh-1",
      expiresInSec: 0,
      refresh: async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("refresh endpoint unavailable");
        }
        return { accessToken: "fresh", expiresInSec: 3600 };
      },
    });
    const error = await captureError(provider.getToken());
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("refresh endpoint unavailable");
    }
    await expect(provider.getToken()).resolves.toBe("fresh");
    expect(calls).toBe(2);
  });

  test("concurrent callers all see the same refresh failure", async () => {
    let calls = 0;
    const provider = new OAuthTokenProvider({
      accessToken: "stale",
      refreshToken: "refresh-1",
      expiresInSec: 0,
      refresh: async () => {
        calls += 1;
        await sleep(10);
        throw new Error("refresh rejected");
      },
    });
    const results = await Promise.all(
      Array.from({ length: 10 }, () => captureError(provider.getToken()))
    );
    expect(calls).toBe(1);
    expect(results.every((entry) => entry instanceof Error)).toBe(true);
  });

  test("the injected clock controls expiry and the skew window", async () => {
    let now = 1_000;
    const provider = new OAuthTokenProvider({
      accessToken: "token",
      refreshToken: "refresh",
      expiresInSec: 100,
      skewSec: 10,
      now: () => now,
      refresh: async () => ({ accessToken: "renewed", expiresInSec: 100 }),
    });
    expect(provider.isExpired()).toBe(false);
    now += 95_000;
    expect(provider.isExpired()).toBe(true);
    expect(await provider.getToken()).toBe("renewed");
    expect(provider.current).toBe("renewed");
    expect(provider.isExpired()).toBe(false);
  });

  test("missing refresh configuration is reported clearly", async () => {
    const provider = new OAuthTokenProvider({ accessToken: "stale", expiresInSec: 0 });
    const error = await captureError(provider.getToken());
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("no refresh implementation");
    }
    const noToken = new OAuthTokenProvider({
      accessToken: "stale",
      expiresInSec: 0,
      refresh: async () => ({ accessToken: "x" }),
    });
    const missing = await captureError(noToken.getToken());
    expect(missing instanceof Error).toBe(true);
    if (missing instanceof Error) {
      expect(missing.message).toContain("no refresh token");
    }
  });

  test("clientWithToken mounts the refreshed bearer token", async () => {
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("authorization"));
      return new Response(JSON.stringify({ value: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const provider = new OAuthTokenProvider({
      accessToken: "stale",
      refreshToken: "refresh-1",
      expiresInSec: 0,
      refresh: async () => ({ accessToken: "fresh-token", expiresInSec: 3600 }),
    });
    const client = await clientWithToken(provider, { fetch: fetchImpl, maxRetries: 0 });
    await client.operationsList();
    expect(seen).toEqual(["Bearer fresh-token"]);
  });
});
