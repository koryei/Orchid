import { describe, expect, test } from "bun:test";
import { MAX_RETRY_DELAY_MS, backoffMs, isRetryableStatus, parseRetryAfter } from "../src/retry";

describe("retryable status classification", () => {
  test("429, 502, 503 and 504 are retryable", () => {
    for (const status of [429, 502, 503, 504]) {
      expect(isRetryableStatus(status)).toBe(true);
    }
  });

  test("success and client errors are not retryable", () => {
    for (const status of [200, 204, 301, 400, 401, 403, 404, 422, 500, 501]) {
      expect(isRetryableStatus(status)).toBe(false);
    }
  });
});

describe("Retry-After parsing", () => {
  test("delta-seconds become bounded milliseconds", () => {
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter("0.25")).toBe(250);
    expect(parseRetryAfter("3600")).toBe(MAX_RETRY_DELAY_MS);
  });

  test("missing, empty and non-positive values fall back", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("0")).toBeNull();
    expect(parseRetryAfter("-5")).toBeNull();
    expect(parseRetryAfter("not-a-number")).toBeNull();
  });

  test("HTTP-date values are converted relative to now", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:27:58 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:00 GMT", now)).toBe(2000);
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:27:00 GMT", now)).toBeNull();
  });
});

describe("exponential backoff", () => {
  test("grows linearly with the attempt and is capped", () => {
    expect(backoffMs(50, 0)).toBe(50);
    expect(backoffMs(50, 1)).toBe(100);
    expect(backoffMs(50, 2)).toBe(150);
    expect(backoffMs(50, 100)).toBe(MAX_RETRY_DELAY_MS);
  });

  test("negative base delays are clamped to zero", () => {
    expect(backoffMs(-10, 3)).toBe(0);
  });
});
