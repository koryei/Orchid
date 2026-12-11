import { describe, expect, test } from "bun:test";
import { runBench } from "../bench/bench";

describe("bench harness", () => {
  test("reports positive ops/sec across real SDK and MCP dispatches", async () => {
    const metrics = await runBench(1000);
    expect(metrics.iterations).toBe(1000);
    expect(metrics.opsPerSec).toBeGreaterThan(0);
    expect(Number.isInteger(metrics.opsPerSec)).toBe(true);
    expect(JSON.parse(JSON.stringify(metrics))).toEqual({
      opsPerSec: metrics.opsPerSec,
      iterations: 1000,
    });
  });
});
