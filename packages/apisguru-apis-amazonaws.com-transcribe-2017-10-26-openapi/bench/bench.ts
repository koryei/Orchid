/**
 * Deterministic dispatch benchmark.
 *
 * Runs at least 10000 real SDK/MCP dispatch iterations and prints, as its last
 * line, JSON like {"opsPerSec": 123456, "iterations": 10000}.
 */
import { runBench } from "./bench-lib";

const ITERATIONS = 10000;

const metrics = await runBench(ITERATIONS);
console.log(JSON.stringify(metrics));
