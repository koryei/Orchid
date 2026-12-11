import { describe, expect, test } from "bun:test";
import path from "node:path";

const benchPath = path.join(import.meta.dir, "..", "bench", "bench.ts");

describe("benchmark harness", () => {
  test("bench.ts runs >= 10000 dispatches and prints opsPerSec/iterations JSON", async () => {
    const proc = Bun.spawn(["bun", benchPath], { stdout: "pipe", stderr: "pipe" });
    const [stdout, exitCode] = await Promise.all([new Response(proc.stdout).text(), proc.exited]);
    expect(exitCode).toBe(0);
    const lines = stdout.trim().split(/\r?\n/);
    const parsed = JSON.parse(lines[lines.length - 1] ?? "{}") as { opsPerSec?: number; iterations?: number };
    expect(typeof parsed.opsPerSec).toBe("number");
    expect(parsed.opsPerSec ?? 0).toBeGreaterThan(0);
    expect(parsed.iterations ?? 0).toBeGreaterThanOrEqual(10000);
  }, 60_000);
});
