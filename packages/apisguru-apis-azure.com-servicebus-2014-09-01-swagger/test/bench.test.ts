import { describe, expect, test } from "bun:test";

const BENCH = new URL("../bench/bench.ts", import.meta.url).pathname;

describe("bench", () => {
  test("runs >= 10000 dispatches and prints valid JSON metrics", () => {
    const result = Bun.spawnSync([process.execPath, BENCH], { stdout: "pipe", stderr: "pipe" });
    expect(result.exitCode).toBe(0);
    const lines = result.stdout.toString().trim().split(/\r?\n/);
    const parsed = JSON.parse(lines[lines.length - 1] ?? "{}") as { opsPerSec?: number; iterations?: number };
    expect(typeof parsed.opsPerSec).toBe("number");
    expect(Number(parsed.opsPerSec)).toBeGreaterThan(0);
    expect(Number(parsed.iterations)).toBeGreaterThanOrEqual(10000);
  }, 60_000);
});
