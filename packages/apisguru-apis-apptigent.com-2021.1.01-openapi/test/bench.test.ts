import { describe, expect, test } from "bun:test";
import { runBench } from "../bench/bench";

describe("dispatch benchmark", () => {
  test("runs real SDK/MCP dispatches and reports positive throughput", async () => {
    const metrics = await runBench(50);
    expect(metrics.iterations).toBe(400);
    expect(metrics.opsPerSec).toBeGreaterThan(0);
    expect(Number.isFinite(metrics.opsPerSec)).toBe(true);
    expect(JSON.parse(JSON.stringify(metrics))).toEqual({
      opsPerSec: metrics.opsPerSec,
      iterations: metrics.iterations,
    });
  });
});
