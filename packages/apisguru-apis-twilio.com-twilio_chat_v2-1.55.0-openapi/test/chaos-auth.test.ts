import { describe, expect, test } from "bun:test";
import { AuthTokenCache, redactToken } from "../src/auth";
import { chaosClient, withServer } from "./chaos-harness";

const serviceSid = "IS00000000000000000000000000000001";

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (error: unknown) => void } {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("chaos: single-flight OAuth refresh", () => {
  test("collapses a burst of 100 callers onto one refresh", async () => {
    let refreshes = 0;
    const gate = deferred<string>();
    const cache = new AuthTokenCache(() => {
      refreshes += 1;
      return gate.promise;
    });
    const callers = Array.from({ length: 100 }, () => cache.get());
    gate.resolve("token-1");
    const tokens = await Promise.all(callers);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(refreshes).toBe(1);
  });

  test("serves the cached token while it is still fresh", async () => {
    let refreshes = 0;
    const cache = new AuthTokenCache(() => {
      refreshes += 1;
      return `token-${refreshes}`;
    }, 60_000);
    expect(await cache.get()).toBe("token-1");
    expect(await cache.get()).toBe("token-1");
    expect(refreshes).toBe(1);
  });

  test("refreshes again once the TTL expired", async () => {
    let refreshes = 0;
    const cache = new AuthTokenCache(() => {
      refreshes += 1;
      return `token-${refreshes}`;
    }, 0);
    expect(await cache.get()).toBe("token-1");
    expect(await cache.get()).toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("a failed refresh reaches every waiter and is never cached", async () => {
    let attempts = 0;
    const gate = deferred<string>();
    const cache = new AuthTokenCache(() => {
      attempts += 1;
      if (attempts === 1) return gate.promise;
      return Promise.resolve("recovered");
    });
    const waiters = [cache.get(), cache.get(), cache.get()];
    gate.reject(new Error("refresh exploded"));
    const results = await Promise.all(waiters.map((waiter) => waiter.catch((error: unknown) => error)));
    expect(results.every((entry) => entry instanceof Error)).toBe(true);
    expect(attempts).toBe(1);
    expect(await cache.get()).toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("an empty token is rejected and not cached", async () => {
    let attempts = 0;
    const cache = new AuthTokenCache(() => {
      attempts += 1;
      return attempts === 1 ? "" : "good-token";
    });
    await expect(cache.get()).rejects.toThrow("empty token");
    expect(await cache.get()).toBe("good-token");
  });

  test("a stale 401 cannot discard a token refreshed after it", async () => {
    let refreshes = 0;
    const cache = new AuthTokenCache(() => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    const stale = await cache.get();
    cache.invalidate(stale);
    const fresh = await cache.get();
    expect(fresh).not.toBe(stale);
    cache.invalidate(stale);
    expect(await cache.get()).toBe(fresh);
  });

  test("invalidate without an argument forces the next caller to refresh", async () => {
    let refreshes = 0;
    const cache = new AuthTokenCache(() => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    const first = await cache.get();
    cache.invalidate();
    const second = await cache.get();
    expect(second).not.toBe(first);
    expect(refreshes).toBe(2);
  });

  test("refresh errors are redacted before they reach the caller", async () => {
    const cache = new AuthTokenCache(() => {
      throw new Error("exchange rejected for Basic c2VjcmV0OnRva2Vu");
    });
    const error = await cache.get().catch((failure: unknown) => failure);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("c2VjcmV0OnRva2Vu");
    expect(message).toContain("[REDACTED]");
  });

  test("redactToken removes bearer and basic credentials", () => {
    expect(redactToken("Authorization: Bearer abc.def-123")).toBe("Authorization: [REDACTED]");
    expect(redactToken("Authorization: Basic dXNlcjpwYXNz")).toBe("Authorization: [REDACTED]");
    expect(redactToken("no credentials here")).toBe("no credentials here");
  });

  test("a 401 storm against the mock server shares one refreshed token", async () => {
    await withServer(
      [
        { kind: "json", status: 401, body: { message: "expired" } },
        { kind: "json", status: 401, body: { message: "expired" } },
        { kind: "json", status: 401, body: { message: "expired" } },
        { kind: "json", body: { sid: serviceSid } },
      ],
      async (server) => {
        let refreshes = 0;
        const cache = new AuthTokenCache(async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 5));
          return `bearer-${refreshes}`;
        });
        const client = chaosClient(server, { maxRetries: 0 });
        const stale = await cache.get();
        const attempt = async (): Promise<void> => {
          try {
            await client.fetchService(serviceSid);
          } catch {
            cache.invalidate(stale);
          }
        };
        await Promise.all([attempt(), attempt(), attempt()]);
        const tokens = await Promise.all([cache.get(), cache.get(), cache.get()]);
        expect(refreshes).toBe(2);
        expect(new Set(tokens)).toEqual(new Set(["bearer-2"]));
      }
    );
  });
});
