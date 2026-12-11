import { expect, test } from "bun:test";

test("bench/bench.ts dispatches >= 10000 operations and prints throughput JSON", async () => {
  const lines: string[] = [];
  const original = console.log;
  console.log = (...args: unknown[]): void => {
    lines.push(args.map((arg) => String(arg)).join(" "));
  };
  try {
    await import("../bench/bench");
  } finally {
    console.log = original;
  }
  const last = lines[lines.length - 1] ?? "";
  const parsed = JSON.parse(last) as { opsPerSec: number; iterations: number };
  expect(parsed.iterations).toBeGreaterThanOrEqual(10_000);
  expect(parsed.opsPerSec).toBeGreaterThan(0);
});
