import { expect, test } from "bun:test";

test("benchmark emits valid metrics", async () => {
  const proc = Bun.spawn(["bun", "bench/bench.ts"], {
    cwd: `${import.meta.dir}/..`,
    stdout: "pipe",
    stderr: "pipe",
  });
  const out = await new Response(proc.stdout).text();
  const err = await new Response(proc.stderr).text();
  const code = await proc.exited;
  expect(err).toBe("");
  expect(code).toBe(0);
  const lines = out.trim().split(/\r?\n/);
  const parsed = JSON.parse(lines[lines.length - 1] ?? "{}") as {
    opsPerSec?: number;
    iterations?: number;
  };
  expect(typeof parsed.opsPerSec).toBe("number");
  expect(Number(parsed.opsPerSec)).toBeGreaterThan(0);
  expect(Number.isFinite(Number(parsed.opsPerSec))).toBe(true);
  expect(Number(parsed.iterations)).toBeGreaterThanOrEqual(10000);
});
