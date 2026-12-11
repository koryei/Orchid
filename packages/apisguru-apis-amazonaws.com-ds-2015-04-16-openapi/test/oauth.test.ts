/**
 * OAuth-style token refresh race suite.
 *
 * A burst of concurrent callers must share exactly one refresh, a failed
 * refresh must never be cached, and invalidation while a refresh is still in
 * flight must win: the stale refresh can not repopulate the cache.
 */
import { describe, expect, test } from "bun:test";
import { SingleFlightTokenProvider, type TokenProvider } from "../src/security";

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve = (): void => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("token refresh races", () => {
  test("20 concurrent callers share one refresh", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });

    const tokens = await Promise.all(Array.from({ length: 20 }, () => provider.getToken()));

    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(refreshes).toBe(1);
  });

  test("a cached token is returned without another refresh", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });

    expect(await provider.getToken()).toBe("token-1");
    expect(await provider.getToken()).toBe("token-1");
    expect(refreshes).toBe(1);
  });

  test("invalidate during an in-flight refresh prevents the stale token being cached", async () => {
    const gate = deferred();
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      const current = refreshes;
      if (current === 1) {
        await gate.promise;
      }
      return `token-${current}`;
    });

    const stale = provider.getToken();
    provider.invalidate();
    const fresh = provider.getToken();

    expect(await fresh).toBe("token-2");

    gate.resolve();
    expect(await stale).toBe("token-1");

    expect(await provider.getToken()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("invalidate after a refresh completes triggers exactly one more refresh", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });

    expect(await provider.getToken()).toBe("token-1");
    provider.invalidate();
    const again = await Promise.all([provider.getToken(), provider.getToken(), provider.getToken()]);

    expect(new Set(again)).toEqual(new Set(["token-2"]));
    expect(refreshes).toBe(2);
  });

  test("a failed refresh is not cached and the next call retries", async () => {
    let attempts = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    });

    await expect(provider.getToken()).rejects.toThrow("refresh failed");
    expect(await provider.getToken()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("a failed refresh is shared by every concurrent caller", async () => {
    let attempts = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      throw new Error("refresh failed");
    });

    const results = await Promise.allSettled(Array.from({ length: 5 }, () => provider.getToken()));

    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("satisfies the TokenProvider interface", async () => {
    const provider: TokenProvider = new SingleFlightTokenProvider(async () => "token-x");
    expect(await provider.getToken()).toBe("token-x");
  });
});
