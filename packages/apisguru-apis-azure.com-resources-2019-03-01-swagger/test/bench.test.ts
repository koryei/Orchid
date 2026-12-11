import { describe, expect, test } from "bun:test";
import { clampSlice } from "../src/table";

describe("bench harness", () => {
  test("clampSlice keeps a slice inside the sequence bounds", () => {
    expect(clampSlice({ from: 0, to: 500 }, 12000)).toEqual({ from: 0, to: 500 });
    expect(clampSlice({ from: 11800, to: 12300 }, 12000)).toEqual({ from: 11800, to: 12000 });
    expect(clampSlice({ from: -5, to: 10 }, 3)).toEqual({ from: 0, to: 3 });
    expect(clampSlice({ from: 7, to: 2 }, 10)).toEqual({ from: 7, to: 7 });
  });

  test("bench/bench.ts prints opsPerSec and at least 10000 iterations", () => {
    const benchPath = `${import.meta.dir}/../bench/bench.ts`;
    const result = Bun.spawnSync({ cmd: ["bun", benchPath], stdout: "pipe", stderr: "pipe" });
    const stdout = result.stdout.toString();
    const stderr = result.stderr.toString();
    expect(stderr).toBe("");
    expect(result.exitCode).toBe(0);
    const lines = stdout.trim().split(/\r?\n/);
    const metrics = JSON.parse(lines[lines.length - 1] ?? "{}");
    expect(typeof metrics.opsPerSec).toBe("number");
    expect(metrics.opsPerSec).toBeGreaterThan(0);
    expect(metrics.iterations).toBeGreaterThanOrEqual(10000);
  });
});
