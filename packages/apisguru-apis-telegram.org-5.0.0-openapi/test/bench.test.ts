/**
 * Smoke test for `bench/bench.ts`: it must really run the dispatch loop and
 * print machine-readable metrics as its last line.
 */
import { describe, expect, test } from "bun:test";
import { join } from "node:path";

describe("bench: dispatch benchmark", () => {
  test("runs at least 10000 dispatches and prints JSON metrics last", () => {
    const bench = join(import.meta.dir, "..", "bench", "bench.ts");
    const run = Bun.spawnSync(["bun", bench]);
    expect(run.exitCode).toBe(0);
    const lines = run.stdout.toString().trim().split(/\r?\n/);
    const parsed = JSON.parse(lines[lines.length - 1] ?? "{}") as { opsPerSec?: number; iterations?: number };
    expect(typeof parsed.opsPerSec).toBe("number");
    expect(parsed.opsPerSec ?? 0).toBeGreaterThan(0);
    expect(parsed.iterations ?? 0).toBeGreaterThanOrEqual(10000);
  }, 20000);
});
