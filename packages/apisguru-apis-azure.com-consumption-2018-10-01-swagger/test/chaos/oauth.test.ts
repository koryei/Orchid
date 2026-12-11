import { describe, expect, test } from "bun:test";
import { ApiError } from "../../src/client";
import { TokenManager, createTokenManager } from "../../src/oauth";

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = (): void => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("chaos: OAuth single-flight refresh races", () => {
  test("50 concurrent callers trigger exactly one refresh", async () => {
    let refreshes = 0;
    const manager = new TokenManager({ now: () => 0 });
    const gate = deferred();
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await gate.promise;
      return `token-${refreshes}`;
    };
    const pending = Array.from({ length: 50 }, () => manager.getToken(refresh));
    gate.resolve();
    const tokens = await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(manager.refreshes).toBe(1);
  });

  test("a second wave after expiry starts a fresh refresh instead of reusing the settled one", async () => {
    let clock = 0;
    let refreshes = 0;
    const manager = new TokenManager({ now: () => clock, skewMs: 0 });
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    await expect(manager.getToken(refresh, 1_000)).resolves.toBe("token-1");
    clock = 5_000;
    const wave = await Promise.all(Array.from({ length: 5 }, () => manager.getToken(refresh, 1_000)));
    expect(refreshes).toBe(2);
    expect(new Set(wave)).toEqual(new Set(["token-2"]));
  });

  test("a cached token inside the skew is returned without refreshing", async () => {
    let refreshes = 0;
    const manager = createTokenManager({ accessToken: "cached", expiresAt: 10_000_000, now: () => 0, skewMs: 1_000 });
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      return "fresh";
    };
    const tokens = await Promise.all(Array.from({ length: 10 }, () => manager.getToken(refresh)));
    expect(refreshes).toBe(0);
    expect(new Set(tokens)).toEqual(new Set(["cached"]));
    expect(manager.current).toBe("cached");
  });

  test("a token inside the expiry skew is treated as expired", () => {
    const manager = new TokenManager({ accessToken: "soon", expiresAt: 1_000, now: () => 900, skewMs: 200 });
    expect(manager.isExpired()).toBe(true);
    const fresh = new TokenManager({ accessToken: "later", expiresAt: 1_000, now: () => 100, skewMs: 200 });
    expect(fresh.isExpired()).toBe(false);
  });

  test("a rejected refresh is not cached: the next caller retries", async () => {
    const manager = new TokenManager({ now: () => 0 });
    let attempts = 0;
    const flaky = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh rejected");
      }
      return "token-ok";
    };
    const failed = await Promise.allSettled([manager.getToken(flaky), manager.getToken(flaky)]);
    expect(failed.every((entry) => entry.status === "rejected")).toBe(true);
    await expect(manager.getToken(flaky)).resolves.toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("a 401 rotates the token exactly once across concurrent withToken calls", async () => {
    let refreshes = 0;
    const manager = new TokenManager({ accessToken: "stale", expiresAt: Number.MAX_SAFE_INTEGER });
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `rotated-${refreshes}`;
    };
    const seen: string[] = [];
    const call = (): Promise<string> =>
      manager.withToken(
        async (token) => {
          seen.push(token);
          if (token === "stale") {
            throw new ApiError("HTTP 401", 401, undefined);
          }
          return token;
        },
        refresh
      );
    const results = await Promise.all(Array.from({ length: 5 }, call));
    expect(refreshes).toBe(1);
    expect(new Set(results)).toEqual(new Set(["rotated-1"]));
    expect(seen.filter((token) => token === "stale")).toHaveLength(5);
  });

  test("a non-401 failure is propagated without refreshing", async () => {
    let refreshes = 0;
    const manager = new TokenManager({ accessToken: "t", expiresAt: Number.MAX_SAFE_INTEGER });
    const error = await manager
      .withToken(
        async () => {
          throw new ApiError("HTTP 500", 500, undefined);
        },
        async () => {
          refreshes += 1;
          return "next";
        }
      )
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(refreshes).toBe(0);
  });

  test("a refresh that fails to rotate the token is reported instead of replaying it", async () => {
    const manager = new TokenManager({ accessToken: "same", expiresAt: Number.MAX_SAFE_INTEGER });
    await expect(
      manager.withToken(
        async () => {
          throw new ApiError("HTTP 401", 401, undefined);
        },
        async () => "same"
      )
    ).rejects.toThrow("did not rotate");
  });

  test("forceRefresh collapses concurrent callers and bumps the refresh counter once", async () => {
    const manager = new TokenManager({ accessToken: "initial", expiresAt: Number.MAX_SAFE_INTEGER });
    let refreshes = 0;
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `rotated-${refreshes}`;
    };
    const tokens = await Promise.all(Array.from({ length: 12 }, () => manager.forceRefresh(refresh)));
    expect(refreshes).toBe(1);
    expect(manager.refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["rotated-1"]));
    expect(manager.current).toBe("rotated-1");
  });
});
