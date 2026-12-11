import { expect, test } from "bun:test";
import { DEFAULT_ITERATIONS, runBench } from "../bench/bench";

test("benchmark runs at least 10,000 dispatches and reports positive throughput", async () => {
  const metrics = await runBench();
  expect(metrics.iterations).toBeGreaterThanOrEqual(10_000);
  expect(metrics.iterations).toBe(DEFAULT_ITERATIONS);
  expect(metrics.opsPerSec).toBeGreaterThan(0);
  expect(Number.isFinite(metrics.opsPerSec)).toBe(true);
});

test("benchmark honours a smaller explicit iteration budget", async () => {
  const metrics = await runBench(1_000);
  expect(metrics.iterations).toBe(1_000);
  expect(metrics.opsPerSec).toBeGreaterThan(0);
});
