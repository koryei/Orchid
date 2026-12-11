/**
 * Retry policy unit suite.
 *
 * Pins the backoff maths and the abortable sleep, which the chaos suite only
 * exercises indirectly.
 */
import { describe, expect, test } from "bun:test";
import { DEFAULT_MAX_RETRY_DELAY_MS, isRetryableStatus, retryDelayMs, sleep } from "../src/retry";

describe("retry policy", () => {
  test("classifies exactly the transient statuses", () => {
    for (const status of [429, 502, 503, 504]) {
      expect(isRetryableStatus(status)).toBe(true);
    }
    for (const status of [200, 204, 400, 401, 403, 404, 409, 422, 500, 501]) {
      expect(isRetryableStatus(status)).toBe(false);
    }
  });

  test("honors Retry-After seconds, clamped to the cap", () => {
    expect(retryDelayMs(0, "0")).toBe(0);
    expect(retryDelayMs(0, "1")).toBe(1000);
    expect(retryDelayMs(0, "1", 250)).toBe(250);
    expect(retryDelayMs(0, "999999")).toBe(DEFAULT_MAX_RETRY_DELAY_MS);
  });

  test("honors an HTTP-date Retry-After", () => {
    const future = new Date(Date.now() + 5_000).toUTCString();
    const delay = retryDelayMs(0, future, 60_000);
    expect(delay).toBeGreaterThan(1_000);
    expect(delay).toBeLessThanOrEqual(60_000);
    const past = new Date(Date.now() - 5_000).toUTCString();
    expect(retryDelayMs(0, past)).toBe(0);
  });

  test("grows exponentially without a Retry-After hint", () => {
    expect(retryDelayMs(0, null)).toBe(50);
    expect(retryDelayMs(1, null)).toBe(100);
    expect(retryDelayMs(2, null)).toBe(200);
    expect(retryDelayMs(10, null)).toBe(DEFAULT_MAX_RETRY_DELAY_MS);
  });

  test("ignores an unparseable Retry-After", () => {
    expect(retryDelayMs(1, "soon")).toBe(100);
    expect(retryDelayMs(1, "")).toBe(100);
    expect(retryDelayMs(1, "-5")).toBe(100);
  });

  test("sleep resolves and rejects on abort", async () => {
    await expect(sleep(1)).resolves.toBeUndefined();
    const controller = new AbortController();
    const pending = sleep(5_000, controller.signal);
    controller.abort();
    await expect(pending).rejects.toThrow();
    await expect(sleep(5_000, controller.signal)).rejects.toThrow();
  });
});
