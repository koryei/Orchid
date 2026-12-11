import { describe, expect, test } from "bun:test";
import path from "node:path";

describe("bench harness", () => {
  test("bench/bench.ts runs >= 10000 dispatches and prints JSON metrics", () => {
    const benchFile = path.join(import.meta.dir, "..", "bench", "bench.ts");
    const result = Bun.spawnSync({ cmd: ["bun", benchFile], stdout: "pipe", stderr: "pipe" });
    expect(result.exitCode).toBe(0);
    const lines = result.stdout.toString().trim().split(/\r?\n/);
    const last = JSON.parse(lines[lines.length - 1] ?? "{}") as { opsPerSec?: number; iterations?: number };
    expect(typeof last.opsPerSec).toBe("number");
    expect(last.opsPerSec ?? 0).toBeGreaterThan(0);
    expect(last.iterations ?? 0).toBeGreaterThanOrEqual(10_000);
  }, 30_000);
});
