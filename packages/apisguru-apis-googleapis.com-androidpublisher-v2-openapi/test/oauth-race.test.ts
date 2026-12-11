import { describe, expect, test } from "bun:test";
import { TokenSource } from "../src/auth";

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolveFn: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    resolveFn = resolve;
  });
  return { promise, resolve: resolveFn };
}

describe("chaos: OAuth refresh race", () => {
  test("concurrent getToken calls share a single refresh round-trip", async () => {
    const gate = deferred<void>();
    let refreshes = 0;
    const source = new TokenSource({
      refresh: async () => {
        refreshes += 1;
        await gate.promise;
        return { token: "fresh-1", expiresInMs: 1_000 };
      },
    });
    const pending = Array.from({ length: 8 }, () => source.getToken());
    expect(refreshes).toBe(1);
    gate.resolve();
    const tokens = await Promise.all(pending);
    expect(new Set(tokens)).toEqual(new Set(["fresh-1"]));
    expect(refreshes).toBe(1);
    expect(source.refreshes).toBe(1);
    expect(source.current).toBe("fresh-1");
  });

  test("a cached token is reused until it expires", async () => {
    let clock = 0;
    let refreshes = 0;
    const source = new TokenSource({
      now: () => clock,
      refresh: async () => {
        refreshes += 1;
        return { token: `t-${refreshes}`, expiresInMs: 100 };
      },
    });
    expect(await source.getToken()).toBe("t-1");
    clock = 99;
    expect(await source.getToken()).toBe("t-1");
    clock = 100;
    expect(await source.getToken()).toBe("t-2");
    expect(refreshes).toBe(2);
  });

  test("invalidate from many callers after a 401 rotates the token once", async () => {
    let refreshes = 0;
    const source = new TokenSource({
      initialToken: "stale",
      refresh: async (stale) => {
        refreshes += 1;
        expect(stale).toBe("stale");
        await Bun.sleep(5);
        return { token: "rotated", expiresInMs: 10_000 };
      },
    });
    const results = await Promise.all(Array.from({ length: 6 }, () => source.invalidate("stale")));
    expect(results.every((token) => token === "rotated")).toBe(true);
    expect(refreshes).toBe(1);
  });

  test("invalidating a token that was already rotated does not refresh again", async () => {
    let refreshes = 0;
    const source = new TokenSource({
      initialToken: "old",
      refresh: async () => {
        refreshes += 1;
        return { token: "new", expiresInMs: 10_000 };
      },
    });
    expect(await source.getToken()).toBe("old");
    expect(await source.invalidate("old")).toBe("new");
    expect(refreshes).toBe(1);
    expect(await source.invalidate("old")).toBe("new");
    expect(refreshes).toBe(1);
  });

  test("a failed refresh clears the in-flight slot so the next call retries", async () => {
    let attempts = 0;
    const source = new TokenSource({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh network error");
        }
        return { token: "recovered", expiresInMs: 1_000 };
      },
    });
    await expect(source.getToken()).rejects.toThrow("refresh network error");
    await expect(source.getToken()).resolves.toBe("recovered");
    expect(attempts).toBe(2);
    expect(source.refreshes).toBe(1);
  });

  test("concurrent callers all observe the same refresh failure", async () => {
    const gate = deferred<void>();
    const source = new TokenSource({
      refresh: async () => {
        await gate.promise;
        throw new Error("invalid_grant");
      },
    });
    const pending = [source.getToken(), source.getToken(), source.getToken()];
    gate.resolve();
    const results = await Promise.allSettled(pending);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(source.current).toBeUndefined();
  });

  test("an empty token from the refresh endpoint is rejected loudly", async () => {
    const source = new TokenSource({ refresh: async () => ({ token: "" }) });
    await expect(source.getToken()).rejects.toThrow("empty token");
    expect(source.current).toBeUndefined();
  });

  test("clear() forces the next caller to refresh", async () => {
    let refreshes = 0;
    const source = new TokenSource({
      initialToken: "seed",
      refresh: async () => {
        refreshes += 1;
        return { token: "next", expiresInMs: 1_000 };
      },
    });
    expect(await source.getToken()).toBe("seed");
    source.clear();
    expect(source.current).toBeUndefined();
    expect(await source.getToken()).toBe("next");
    expect(refreshes).toBe(1);
  });

  test("expiresInMs is measured from the clock at completion, not at start", async () => {
    let clock = 0;
    const source = new TokenSource({
      now: () => clock,
      refresh: async () => {
        await Bun.sleep(5);
        clock = 500;
        return { token: "slow", expiresInMs: 100 };
      },
    });
    expect(await source.getToken()).toBe("slow");
    clock = 550;
    expect(await source.getToken()).toBe("slow");
    clock = 600;
    expect(await source.getToken()).toBe("slow");
    expect(source.refreshes).toBe(2);
  });
});
