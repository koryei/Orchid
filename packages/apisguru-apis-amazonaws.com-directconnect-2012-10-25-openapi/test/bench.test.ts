import { describe, expect, test } from "bun:test";
import { MIN_ITERATIONS, runBench, warmup } from "../bench/bench";

describe("benchmark harness", () => {
  test("warmup accepts the endpoint manifest", () => {
    expect(() => warmup()).not.toThrow();
  });

  test("reports positive ops/sec over at least 10000 iterations", async () => {
    const metrics = await runBench(MIN_ITERATIONS);

    expect(metrics.iterations).toBeGreaterThanOrEqual(10_000);
    expect(metrics.opsPerSec).toBeGreaterThan(0);
    expect(Number.isFinite(metrics.opsPerSec)).toBe(true);
  }, 60_000);
});
