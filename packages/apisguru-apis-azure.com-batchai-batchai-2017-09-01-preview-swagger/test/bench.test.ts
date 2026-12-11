import { describe, expect, test } from "bun:test";
import path from "node:path";

describe("benchmark harness", () => {
  test("bench/bench.ts runs >= 10000 dispatches and prints valid JSON metrics", () => {
    const benchPath = path.join(import.meta.dir, "..", "bench", "bench.ts");
    const result = Bun.spawnSync(["bun", benchPath], { stdout: "pipe", stderr: "pipe" });
    const stdout = result.stdout.toString();
    const stderr = result.stderr.toString();
    expect(result.exitCode, stderr).toBe(0);
    const lines = stdout.trim().split(/\r?\n/);
    const parsed = JSON.parse(lines[lines.length - 1] ?? "{}") as { opsPerSec?: number; iterations?: number };
    expect(typeof parsed.opsPerSec).toBe("number");
    expect(parsed.opsPerSec ?? 0).toBeGreaterThan(0);
    expect(parsed.iterations ?? 0).toBeGreaterThanOrEqual(10_000);
  }, 20_000);
});
