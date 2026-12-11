/**
 * Deterministic, dependency-free micro-benchmark harness used by `bench/bench.ts`.
 *
 * It measures real asynchronous dispatch throughput (promise resolution per
 * tick) with a warm-up phase so the reported ops/sec is stable across hosts.
 */

export interface BenchmarkResult {
  readonly opsPerSec: number;
  readonly iterations: number;
}

export interface BenchmarkOptions {
  /** Minimum number of measured iterations (default 10,000). */
  readonly iterations?: number;
  /** Iterations executed before measuring, to warm the JIT (default 1,000). */
  readonly warmup?: number;
  /** Hard time budget for the measured phase in milliseconds. */
  readonly maxMs?: number;
  /** Injectable monotonic clock, in milliseconds. */
  readonly now?: () => number;
}

const DEFAULT_ITERATIONS = 10_000;
const DEFAULT_WARMUP = 1_000;
const DEFAULT_MAX_MS = 5_000;

/**
 * Run `task` repeatedly and report throughput.
 *
 * The measured phase always runs at least `iterations` times (so the metric is
 * comparable between hosts) and stops early once `maxMs` is exceeded.
 */
export async function benchmark(
  task: (iteration: number) => Promise<void> | void,
  options: BenchmarkOptions = {}
): Promise<BenchmarkResult> {
  const iterations = Math.max(1, Math.trunc(options.iterations ?? DEFAULT_ITERATIONS));
  const warmup = Math.max(0, Math.trunc(options.warmup ?? DEFAULT_WARMUP));
  const maxMs = Math.max(1, options.maxMs ?? DEFAULT_MAX_MS);
  const now = options.now ?? ((): number => performance.now());

  for (let index = 0; index < warmup; index += 1) {
    await task(index);
  }

  const started = now();
  let executed = 0;
  for (let index = 0; index < iterations; index += 1) {
    await task(index);
    executed += 1;
    if (now() - started >= maxMs) break;
  }
  const elapsed = Math.max(now() - started, 0.001);
  const opsPerSec = Math.round((executed / elapsed) * 1000);
  return { opsPerSec: Math.max(1, opsPerSec), iterations: executed };
}
