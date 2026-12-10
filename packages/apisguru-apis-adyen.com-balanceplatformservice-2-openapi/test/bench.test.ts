import { describe, expect, test } from "bun:test";
import path from "node:path";

const BENCH_FILE = path.join(import.meta.dir, "..", "bench", "bench.ts");

describe("bench: SDK/MCP dispatch benchmark", () => {
  test("prints opsPerSec and at least 10000 iterations", () => {
    const result = Bun.spawnSync([process.execPath, BENCH_FILE], {
      cwd: path.join(import.meta.dir, ".."),
      stdout: "pipe",
      stderr: "pipe",
    });
    const stdout = result.stdout.toString();
    expect(result.exitCode).toBe(0);

    const lines = stdout.trim().split(/\r?\n/);
    const last = lines[lines.length - 1] ?? "";
    const metrics = JSON.parse(last) as { opsPerSec: number; iterations: number };

    expect(typeof metrics.opsPerSec).toBe("number");
    expect(metrics.opsPerSec).toBeGreaterThan(0);
    expect(metrics.iterations).toBeGreaterThanOrEqual(10000);
  });
});
