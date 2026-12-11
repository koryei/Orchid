import { describe, expect, test } from "bun:test";
import {
  MAX_BACKOFF_MS,
  abortError,
  backoffDelayMs,
  isRetryableStatus,
  linkAbort,
} from "../src/resilience";

describe("resilience helpers", () => {
  test("classifies retryable statuses", () => {
    for (const status of [429, 500, 502, 503, 504]) {
      expect(isRetryableStatus(status)).toBe(true);
    }
    for (const status of [200, 204, 400, 401, 403, 404]) {
      expect(isRetryableStatus(status)).toBe(false);
    }
  });

  test("parses Retry-After as delta seconds and clamps it", () => {
    expect(backoffDelayMs(0, "0")).toBe(0);
    expect(backoffDelayMs(0, "1")).toBe(1000);
    expect(backoffDelayMs(0, "3600")).toBe(MAX_BACKOFF_MS);
  });

  test("parses Retry-After as an HTTP date", () => {
    const date = new Date(Date.now() + 1500).toUTCString();
    const delay = backoffDelayMs(0, date);
    expect(delay).toBeGreaterThan(0);
    expect(delay).toBeLessThanOrEqual(MAX_BACKOFF_MS);
  });

  test("falls back to linear backoff for garbage or missing headers", () => {
    expect(backoffDelayMs(0, null)).toBe(50);
    expect(backoffDelayMs(1, undefined)).toBe(100);
    expect(backoffDelayMs(3, "not-a-date")).toBe(200);
  });

  test("abortError carries the platform abort name", () => {
    const error = abortError();
    expect(error.name).toBe("AbortError");
    expect(error.message.length).toBeGreaterThan(0);
  });

  test("linkAbort aborts on timeout and releases its timer", async () => {
    const link = linkAbort(undefined, 5);
    expect(link.controller.signal.aborted).toBe(false);
    await Bun.sleep(20);
    expect(link.controller.signal.aborted).toBe(true);
    link.release();
  });

  test("linkAbort propagates an external abort", () => {
    const external = new AbortController();
    const link = linkAbort(external.signal, 1000);
    external.abort();
    expect(link.controller.signal.aborted).toBe(true);
    link.release();
  });

  test("linkAbort aborts immediately for an already aborted signal", () => {
    const external = new AbortController();
    external.abort();
    const link = linkAbort(external.signal, 1000);
    expect(link.controller.signal.aborted).toBe(true);
    link.release();
  });
});
