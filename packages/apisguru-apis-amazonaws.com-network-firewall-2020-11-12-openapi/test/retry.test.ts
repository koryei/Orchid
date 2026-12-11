import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BACKOFF_MS,
  MAX_BACKOFF_MS,
  MAX_RETRY_AFTER_MS,
  parseRetryAfter,
  retryDelay,
} from "../src/retry";

describe("retry: Retry-After parsing", () => {
  test("reads delta-seconds values, including fractions", () => {
    expect(parseRetryAfter("2")).toBe(2_000);
    expect(parseRetryAfter("0.25")).toBe(250);
    expect(parseRetryAfter(" 0 ")).toBe(0);
  });

  test("ignores missing, empty and negative values", () => {
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("")).toBeUndefined();
    expect(parseRetryAfter("   ")).toBeUndefined();
    expect(parseRetryAfter("-3")).toBeUndefined();
  });

  test("converts an HTTP-date into a delay relative to now", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:27:58 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:00 GMT", now)).toBe(2_000);
  });

  test("clamps a date in the past to zero", () => {
    const now = Date.parse("Wed, 21 Oct 2015 07:28:10 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:00 GMT", now)).toBe(0);
  });

  test("returns undefined for unparsable text", () => {
    expect(parseRetryAfter("soon-ish")).toBeUndefined();
  });
});

describe("retry: delay computation", () => {
  test("prefers a usable Retry-After over exponential backoff", () => {
    expect(retryDelay(0, "0.01")).toBe(10);
    expect(retryDelay(5, "1")).toBe(1_000);
  });

  test("clamps an oversized Retry-After", () => {
    expect(retryDelay(0, "3600")).toBe(MAX_RETRY_AFTER_MS);
  });

  test("doubles the exponential backoff per attempt until the cap", () => {
    expect(retryDelay(0, null)).toBe(DEFAULT_BACKOFF_MS);
    expect(retryDelay(1, null)).toBe(DEFAULT_BACKOFF_MS * 2);
    expect(retryDelay(2, null)).toBe(DEFAULT_BACKOFF_MS * 4);
    expect(retryDelay(20, null)).toBe(MAX_BACKOFF_MS);
  });

  test("falls back to backoff when Retry-After is unusable", () => {
    expect(retryDelay(0, "later")).toBe(DEFAULT_BACKOFF_MS);
    expect(retryDelay(0, "")).toBe(DEFAULT_BACKOFF_MS);
  });
});
