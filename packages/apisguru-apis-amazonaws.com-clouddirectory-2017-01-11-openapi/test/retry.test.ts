/**
 * Retry policy unit tests: Retry-After parsing, backoff growth and clamping.
 */
import { describe, expect, test } from "bun:test";
import { MAX_RETRY_DELAY_MS, RETRYABLE_STATUS, parseRetryAfter, retryDelayMs } from "../src/index";

describe("retry policy", () => {
  test("retryable statuses cover throttling and transient outages", () => {
    for (const status of [429, 500, 502, 503, 504]) {
      expect(RETRYABLE_STATUS.has(status)).toBe(true);
    }
    for (const status of [400, 401, 403, 404, 409]) {
      expect(RETRYABLE_STATUS.has(status)).toBe(false);
    }
  });

  test("parses delta-seconds Retry-After values", () => {
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter(" 1.5 ")).toBe(1500);
  });

  test("parses HTTP-date Retry-After values relative to now", () => {
    const now = Date.parse("Mon, 01 Jan 2024 00:00:00 GMT");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:03 GMT", now)).toBe(3000);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:00 GMT", now)).toBe(0);
  });

  test("rejects absent, empty, negative and unparseable values", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("-1")).toBeNull();
    expect(parseRetryAfter("soon")).toBeNull();
  });

  test("honours Retry-After but clamps it to the maximum delay", () => {
    expect(retryDelayMs(0, 10, "1")).toBe(1000);
    expect(retryDelayMs(0, 10, "600")).toBe(MAX_RETRY_DELAY_MS);
  });

  test("grows exponentially when no Retry-After header is present", () => {
    const delays = [0, 1, 2, 3].map((attempt) => retryDelayMs(attempt, 25, null));
    expect(delays).toEqual([25, 50, 100, 200]);
    expect(retryDelayMs(20, 25, null)).toBe(MAX_RETRY_DELAY_MS);
  });
});
