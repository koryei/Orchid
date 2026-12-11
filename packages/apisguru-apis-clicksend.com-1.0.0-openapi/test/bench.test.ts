import { describe, expect, test } from "bun:test";
import { runMcpDispatch, runSdkDispatch } from "../bench/bench";

describe("benchmark harness", () => {
  test("SDK dispatch sustains a measurable throughput over real iterations", async () => {
    const stats = await runSdkDispatch(1_000);
    expect(stats.iterations).toBe(1_000);
    expect(stats.opsPerSec).toBeGreaterThan(0);
  });

  test("MCP dispatch sustains a measurable throughput over real iterations", async () => {
    const stats = await runMcpDispatch(500);
    expect(stats.iterations).toBe(500);
    expect(stats.opsPerSec).toBeGreaterThan(0);
  });
});
