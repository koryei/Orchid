/**
 * Benchmark dispatch suite.
 *
 * Runs the real bench script and asserts its machine-readable contract, so a
 * regression in dispatch throughput or output shape fails the build.
 */
import { describe, expect, test } from "bun:test";

const BENCH = new URL("../bench/bench.ts", import.meta.url).pathname;

describe("bench/bench.ts", () => {
  test("prints opsPerSec and at least 10000 iterations as its last line", () => {
    const result = Bun.spawnSync({ cmd: ["bun", "run", BENCH], stdout: "pipe", stderr: "pipe" });
    expect(result.exitCode).toBe(0);
    const lines = result.stdout.toString().trim().split("\n");
    const last = lines[lines.length - 1] ?? "";
    const parsed = JSON.parse(last) as { opsPerSec: number; iterations: number };
    expect(typeof parsed.opsPerSec).toBe("number");
    expect(parsed.opsPerSec).toBeGreaterThan(0);
    expect(parsed.iterations).toBeGreaterThanOrEqual(10000);
  }, 60_000);
});
