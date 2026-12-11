import { expect, test } from "bun:test";
import path from "node:path";

test("bench prints opsPerSec and at least 10000 iterations", async () => {
  const benchPath = path.join(import.meta.dir, "..", "bench", "bench.ts");
  const proc = Bun.spawn(["bun", benchPath], { stdout: "pipe", stderr: "pipe" });
  const out = await new Response(proc.stdout).text();
  const err = await new Response(proc.stderr).text();
  expect(await proc.exited, err).toBe(0);
  const lines = out.trim().split(/\r?\n/);
  const parsed = JSON.parse(lines[lines.length - 1] ?? "{}") as { opsPerSec?: number; iterations?: number };
  expect(typeof parsed.opsPerSec).toBe("number");
  expect(parsed.opsPerSec ?? 0).toBeGreaterThan(0);
  expect(parsed.iterations ?? 0).toBeGreaterThanOrEqual(10000);
}, 60000);
