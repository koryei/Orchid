import { describe, expect, test } from "bun:test";
import { MAX_BACKOFF_MS } from "../src/resilience";
import { retryDelayMs, sdkBackoffMs } from "../src/backoff-probe";

describe("retry delay policy", () => {
  test("retryDelayMs combines the header hint with the backoff clamp", () => {
    expect(retryDelayMs({ attempt: 0 })).toBe(50);
    expect(retryDelayMs({ attempt: 0, retryAfter: "0" })).toBe(0);
    expect(retryDelayMs({ attempt: 1, retryAfter: "1" })).toBe(1000);
    expect(retryDelayMs({ attempt: 0, retryAfter: "3600" })).toBe(MAX_BACKOFF_MS);
    expect(retryDelayMs({ attempt: 6 })).toBe(MAX_BACKOFF_MS);
  });

  test("an HTTP-date Retry-After is resolved against the supplied clock", () => {
    const now = Date.parse("2015-10-21T07:28:00Z");
    expect(retryDelayMs({ attempt: 0, retryAfter: "Wed, 21 Oct 2015 07:28:01 GMT", now })).toBe(
      1000
    );
    expect(retryDelayMs({ attempt: 0, retryAfter: "Wed, 21 Oct 2015 07:28:05 GMT", now })).toBe(
      MAX_BACKOFF_MS
    );
  });

  test("an unparseable header falls back to exponential backoff", () => {
    expect(retryDelayMs({ attempt: 2, retryAfter: "later" })).toBe(200);
  });

  test("sdkBackoffMs keeps linear growth and honours the hint", () => {
    expect(sdkBackoffMs(0, 50, null)).toBe(50);
    expect(sdkBackoffMs(1, 50, null)).toBe(100);
    expect(sdkBackoffMs(0, 50, "0")).toBe(0);
    expect(sdkBackoffMs(0, 50, "1")).toBe(1000);
    expect(sdkBackoffMs(0, 50, "9999")).toBe(2000);
  });
});
