import { describe, expect, test } from "bun:test";
import { MAX_RETRY_AFTER_MS, isRetryableStatus, retryDelayMs } from "../src/transport.js";

describe("transport helpers", () => {
  test("classifies retryable statuses", () => {
    for (const status of [429, 502, 503, 504]) {
      expect(isRetryableStatus(status)).toBe(true);
    }
    for (const status of [200, 400, 401, 404, 500]) {
      expect(isRetryableStatus(status)).toBe(false);
    }
  });

  test("honours Retry-After seconds and caps the wait", () => {
    expect(retryDelayMs("1", 0, 20)).toBe(1000);
    expect(retryDelayMs("60", 0, 20)).toBe(MAX_RETRY_AFTER_MS);
  });

  test("falls back to linear backoff without Retry-After", () => {
    expect(retryDelayMs(null, 0, 20)).toBe(20);
    expect(retryDelayMs(null, 2, 20)).toBe(60);
    expect(retryDelayMs("0", 1, 20)).toBe(40);
    expect(retryDelayMs("not-a-number", 1, 20)).toBe(40);
  });
});
