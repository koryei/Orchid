import { describe, expect, test } from "bun:test";
import { MAX_RETRY_WAIT_MS, parseRetryAfter, retryDelay } from "../src/retry";
import { benchmark } from "../src/retro";

describe("retry hints", () => {
  test("parses delta seconds, including fractions", () => {
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter("0.25")).toBe(250);
    expect(parseRetryAfter(" 1 ")).toBe(1000);
  });

  test("clamps a huge hint to the maximum wait", () => {
    expect(parseRetryAfter("3600")).toBe(MAX_RETRY_WAIT_MS);
  });

  test("parses an HTTP-date relative to now", () => {
    const now = Date.parse("2024-05-01T00:00:00Z");
    expect(parseRetryAfter("Wed, 01 May 2024 00:00:01 GMT", now)).toBe(1000);
    expect(parseRetryAfter("Wed, 01 May 2024 00:00:00 GMT", now)).toBe(0);
  });

  test("returns zero for absent, empty, negative or unparsable hints", () => {
    expect(parseRetryAfter(null)).toBe(0);
    expect(parseRetryAfter("")).toBe(0);
    expect(parseRetryAfter("-5")).toBe(0);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("soon-ish")).toBe(0);
  });

  test("falls back to linear backoff without a hint", () => {
    expect(retryDelay(0, 50, null)).toBe(50);
    expect(retryDelay(2, 50, null)).toBe(150);
    expect(retryDelay(0, 0, null)).toBe(1);
    expect(retryDelay(3, 10, "1")).toBe(1000);
  });
});

describe("benchmark harness", () => {
  test("reports positive throughput and the executed iteration count", async () => {
    let runs = 0;
    const result = await benchmark(
      () => {
        runs += 1;
      },
      { iterations: 50, warmup: 5 }
    );
    expect(runs).toBe(55);
    expect(result.iterations).toBe(50);
    expect(result.opsPerSec).toBeGreaterThan(0);
  });

  test("never reports fewer than one op per second", async () => {
    let clock = 0;
    const result = await benchmark(
      () => {
        clock += 1000;
      },
      { iterations: 5, warmup: 0, now: () => clock }
    );
    expect(result.opsPerSec).toBe(1);
    expect(result.iterations).toBeGreaterThanOrEqual(1);
  });

  test("stops early once the time budget is spent", async () => {
    let clock = 0;
    const result = await benchmark(
      () => {
        clock += 4000;
      },
      { iterations: 100, warmup: 0, maxMs: 5000, now: () => clock }
    );
    expect(result.iterations).toBe(2);
    expect(result.opsPerSec).toBeGreaterThan(0);
  });

  test("awaits asynchronous tasks before counting them", async () => {
    const order: number[] = [];
    const result = await benchmark(
      async (iteration) => {
        await Promise.resolve();
        order.push(iteration);
      },
      { iterations: 20, warmup: 2 }
    );
    expect(order).toHaveLength(22);
    expect(result.iterations).toBe(20);
  });
});
