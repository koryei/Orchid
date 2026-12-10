import { describe, expect, test } from "bun:test";
import { runBenchmark } from "../bench/bench";

describe("bench", () => {
  test("runs real dispatches and reports positive throughput", async () => {
    const result = await runBenchmark(200);

    expect(result.iterations).toBe(200);
    expect(result.opsPerSec).toBeGreaterThan(0);
    expect(Number.isFinite(result.opsPerSec)).toBe(true);
  });

  test("the default configuration covers at least 10000 iterations", async () => {
    const source = await Bun.file(new URL("../bench/bench.ts", import.meta.url)).text();
    const match = /const ITERATIONS = ([\d_]+);/.exec(source);

    expect(match).not.toBeNull();
    const declared = Number((match?.[1] ?? "0").replace(/_/g, ""));
    expect(declared).toBeGreaterThanOrEqual(10_000);
  });
});
