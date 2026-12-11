import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import path from "node:path";

const benchPath = path.join(import.meta.dir, "..", "bench", "bench.ts");

describe("benchmark harness", () => {
  test("prints opsPerSec and iterations JSON on its last line", () => {
    const run = spawnSync(process.execPath, [benchPath], {
      encoding: "utf8",
      env: { ...process.env, BENCH_ITERATIONS: "50" },
      timeout: 60_000,
    });
    expect(run.status).toBe(0);
    const lines = run.stdout.trim().split(/\r?\n/);
    const parsed = JSON.parse(lines[lines.length - 1] ?? "{}") as { opsPerSec?: number; iterations?: number };
    expect(typeof parsed.opsPerSec).toBe("number");
    expect(parsed.opsPerSec ?? 0).toBeGreaterThan(0);
    expect(parsed.iterations).toBe(50);
  });
});
