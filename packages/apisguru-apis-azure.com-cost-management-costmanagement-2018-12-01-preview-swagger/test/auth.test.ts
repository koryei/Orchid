import { describe, expect, test } from "bun:test";
import { TokenProvider, type TokenSet } from "../src/auth";

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (reason: unknown) => void } {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason: unknown) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function tokenSet(accessToken: string, expiresAt: number): TokenSet {
  return { accessToken, expiresAt, tokenType: "Bearer" };
}

describe("TokenProvider single-flight refresh", () => {
  test("concurrent callers trigger exactly one token request", async () => {
    const gate = deferred<TokenSet>();
    let calls = 0;
    const provider = new TokenProvider({
      fetchToken: async () => {
        calls += 1;
        return gate.promise;
      },
      now: () => 0,
    });
    const racers = Array.from({ length: 8 }, () => provider.getToken());
    expect(provider.pending).toBe(true);
    gate.resolve(tokenSet("token-a", 120_000));
    const tokens = await Promise.all(racers);
    expect(calls).toBe(1);
    expect(provider.refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-a");
    expect(provider.pending).toBe(false);
  });

  test("a cached fresh token avoids any further refresh", async () => {
    let clock = 0;
    let calls = 0;
    const provider = new TokenProvider({
      fetchToken: async () => {
        calls += 1;
        return tokenSet(`token-${calls}`, clock + 600_000);
      },
      now: () => clock,
    });
    expect(await provider.getToken()).toBe("token-1");
    clock = 100_000;
    expect(await provider.getToken()).toBe("token-1");
    expect(calls).toBe(1);
  });

  test("a token inside the refresh skew window is refreshed", async () => {
    let clock = 0;
    let calls = 0;
    const provider = new TokenProvider({
      fetchToken: async () => {
        calls += 1;
        return tokenSet(`token-${calls}`, clock + 90_000);
      },
      refreshSkewMs: 60_000,
      now: () => clock,
    });
    expect(await provider.getToken()).toBe("token-1");
    clock = 40_000;
    expect(await provider.getToken()).toBe("token-2");
    expect(calls).toBe(2);
  });

  test("a rejected refresh is not cached and the next caller retries", async () => {
    let calls = 0;
    const provider = new TokenProvider({
      fetchToken: async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("identity provider unavailable");
        }
        return tokenSet("recovered", 600_000);
      },
      now: () => 0,
    });
    await expect(provider.getToken()).rejects.toThrow("identity provider unavailable");
    expect(provider.failures).toBe(1);
    expect(provider.pending).toBe(false);
    expect(await provider.getToken()).toBe("recovered");
    expect(provider.refreshes).toBe(2);
  });

  test("concurrent callers share the rejection of one failed refresh", async () => {
    const gate = deferred<TokenSet>();
    let calls = 0;
    const provider = new TokenProvider({
      fetchToken: async () => {
        calls += 1;
        return gate.promise;
      },
      now: () => 0,
    });
    const racers = [provider.getToken(), provider.getToken(), provider.getToken()].map((promise) =>
      promise.catch((error: unknown) => (error instanceof Error ? error.message : "unknown"))
    );
    gate.reject(new Error("oauth 500"));
    const results = await Promise.all(racers);
    expect(calls).toBe(1);
    expect(results).toEqual(["oauth 500", "oauth 500", "oauth 500"]);
  });

  test("invalidate forces the next call to refresh", async () => {
    let calls = 0;
    const provider = new TokenProvider({
      fetchToken: async () => {
        calls += 1;
        return tokenSet(`token-${calls}`, 600_000);
      },
      now: () => 0,
    });
    expect(await provider.getToken()).toBe("token-1");
    provider.invalidate();
    expect(await provider.getToken()).toBe("token-2");
    expect(calls).toBe(2);
  });

  test("an empty access token from the endpoint is refused", async () => {
    const provider = new TokenProvider({
      fetchToken: async () => tokenSet("", 600_000),
      now: () => 0,
    });
    await expect(provider.getToken()).rejects.toThrow("empty access token");
    expect(provider.failures).toBe(1);
  });
});
