/**
 * OAuth refresh race suite.
 *
 * A single-flight refresher is the only thing that keeps a burst of requests
 * from stampeding the authorization server when a token expires. These tests
 * pin that exactly one refresh happens for N concurrent callers, that failures
 * are not cached, and that an invalidated token is refetched.
 */
import { describe, expect, test } from "bun:test";
import { SingleFlightTokenRefresher, abortableSleep } from "../src/resilience";
import { delay } from "./helpers";

describe("oauth refresh race", () => {
  test("ten concurrent callers share exactly one refresh", async () => {
    let issued = 0;
    const refresher = new SingleFlightTokenRefresher(async () => {
      issued += 1;
      await delay(5);
      return `token-${issued}`;
    });

    const tokens = await Promise.all(Array.from({ length: 10 }, () => refresher.getToken()));

    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(refresher.refreshes).toBe(1);
    expect(refresher.current).toBe("token-1");
  });

  test("a cached token short-circuits the refresh function", async () => {
    let issued = 0;
    const refresher = new SingleFlightTokenRefresher(async () => {
      issued += 1;
      return `token-${issued}`;
    });

    expect(await refresher.getToken()).toBe("token-1");
    expect(await refresher.getToken()).toBe("token-1");
    expect(await refresher.getToken()).toBe("token-1");
    expect(refresher.refreshes).toBe(1);
  });

  test("invalidate forces exactly one new refresh for the next burst", async () => {
    let issued = 0;
    const refresher = new SingleFlightTokenRefresher(async () => {
      issued += 1;
      await delay(2);
      return `token-${issued}`;
    });

    expect(await refresher.getToken()).toBe("token-1");
    refresher.invalidate();
    expect(refresher.current).toBeNull();
    const burst = await Promise.all([
      refresher.getToken(),
      refresher.getToken(),
      refresher.getToken(),
    ]);
    expect(new Set(burst)).toEqual(new Set(["token-2"]));
    expect(refresher.refreshes).toBe(2);
  });

  test("a forced refresh does not reuse the cached token", async () => {
    let issued = 0;
    const refresher = new SingleFlightTokenRefresher(async () => {
      issued += 1;
      return `token-${issued}`;
    });

    expect(await refresher.getToken()).toBe("token-1");
    expect(await refresher.getToken(true)).toBe("token-2");
    expect(refresher.refreshes).toBe(2);
  });

  test("a failed refresh is not cached and can be retried", async () => {
    let attempts = 0;
    const refresher = new SingleFlightTokenRefresher(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("authorization server unavailable");
      }
      return "token-recovered";
    });

    await expect(refresher.getToken()).rejects.toThrow(/unavailable/);
    expect(refresher.current).toBeNull();
    expect(await refresher.getToken()).toBe("token-recovered");
    expect(refresher.refreshes).toBe(2);
  });

  test("concurrent callers all observe the same rejection", async () => {
    const refresher = new SingleFlightTokenRefresher(async () => {
      await delay(2);
      throw new Error("refresh denied");
    });
    const results = await Promise.allSettled([
      refresher.getToken(),
      refresher.getToken(),
      refresher.getToken(),
    ]);
    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(refresher.refreshes).toBe(1);
  });
});

describe("abortable sleep", () => {
  test("resolves after the delay without a signal", async () => {
    const started = Date.now();
    await abortableSleep(10);
    expect(Date.now() - started).toBeGreaterThanOrEqual(8);
  });

  test("rejects immediately when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(abortableSleep(1000, controller.signal)).rejects.toBeDefined();
  });

  test("rejects early when the signal aborts mid-sleep", async () => {
    const controller = new AbortController();
    const started = Date.now();
    setTimeout(() => controller.abort(), 5);
    await expect(abortableSleep(500, controller.signal)).rejects.toBeDefined();
    expect(Date.now() - started).toBeLessThan(400);
  });
});
