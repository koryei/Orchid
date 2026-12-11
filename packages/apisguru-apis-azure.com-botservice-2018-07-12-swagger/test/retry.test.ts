import { describe, expect, test } from "bun:test";
import { OrchidClient, isAborted, parseRetryAfter } from "../src/client";

describe("client helpers", () => {
  test("isAborted reports signal state", () => {
    const controller = new AbortController();
    expect(isAborted(undefined)).toBe(false);
    expect(isAborted(controller.signal)).toBe(false);
    controller.abort();
    expect(isAborted(controller.signal)).toBe(true);
  });

  test("parseRetryAfter returns raw milliseconds", () => {
    const now = Date.parse("2024-05-05T00:00:00Z");
    expect(parseRetryAfter("2", now)).toBe(2_000);
    expect(parseRetryAfter("Sun, 05 May 2024 00:00:03 GMT", now)).toBe(3_000);
    expect(parseRetryAfter("invalid", now)).toBeNull();
  });

  test("client clamps retry delays to maxDelayMs", async () => {
    const client = new OrchidClient({
      fetch: async () => new Response("{}", { status: 429, headers: { "Retry-After": "3600" } }),
      maxRetries: 1,
      maxDelayMs: 1,
    });
    const started = Date.now();
    await expect(client.operationsList()).rejects.toThrow("HTTP 429");
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("header validation failures are not retried", async () => {
    let calls = 0;
    const client = new OrchidClient({
      fetch: async () => {
        calls += 1;
        return new Response("{}", { status: 200 });
      },
      headers: { "X-Trace": "a\r\nb" },
      maxRetries: 3,
      baseDelayMs: 100,
    });
    const started = Date.now();
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toBe(0);
    expect(Date.now() - started).toBeLessThan(100);
  });
});
