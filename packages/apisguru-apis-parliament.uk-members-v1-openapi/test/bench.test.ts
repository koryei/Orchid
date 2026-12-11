import { describe, expect, test } from "bun:test";
import { DEFAULT_ITERATIONS, runBench } from "../bench/bench";

describe("bench harness", () => {
  test("reports positive throughput over the requested iteration count", async () => {
    const result = await runBench(150);
    expect(result.iterations).toBe(300);
    expect(result.opsPerSec).toBeGreaterThan(0);
  });

  test("defaults to at least 10000 dispatch iterations", () => {
    expect(DEFAULT_ITERATIONS).toBeGreaterThanOrEqual(10_000);
  });

  test("rejects a non-positive iteration count", async () => {
    await expect(runBench(0)).rejects.toThrow("iterations must be a positive integer");
  });
});
