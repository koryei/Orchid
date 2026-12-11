import { expect, test } from "bun:test";
import path from "node:path";

interface BenchMetrics {
  opsPerSec: number;
  iterations: number;
}

function runBench(): BenchMetrics {
  const benchFile = path.join(import.meta.dir, "..", "bench", "bench.ts");
  const result = Bun.spawnSync({ cmd: ["bun", benchFile], stdout: "pipe", stderr: "pipe" });
  const stdout = result.stdout.toString();
  expect(result.exitCode).toBe(0);
  const lines = stdout.trim().split(/\r?\n/);
  const last = lines[lines.length - 1] ?? "";
  return JSON.parse(last) as BenchMetrics;
}

test("bench/bench.ts dispatches >= 10000 iterations and reports positive throughput", () => {
  const metrics = runBench();
  expect(metrics.iterations).toBeGreaterThanOrEqual(10_000);
  expect(metrics.opsPerSec).toBeGreaterThan(0);
  expect(Number.isFinite(metrics.opsPerSec)).toBe(true);
}, 60_000);
