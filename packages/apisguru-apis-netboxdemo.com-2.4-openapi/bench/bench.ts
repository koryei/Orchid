/**
 * Deterministic micro-benchmark for the NetBox SDK/MCP dispatch path.
 *
 * Every iteration dispatches one real SDK endpoint through the MCP tool
 * catalogue against an in-process mock transport (no network, no timers).
 * Prints `{"opsPerSec": N, "iterations": M}` as the last line.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

/** Iterations executed by the CLI entry point. */
export const ITERATIONS = 10_000;

const payload = JSON.stringify({ count: 1, results: [{ id: 1, name: "ams01" }] });

const mockFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

/**
 * Dispatch `iterations` SDK/MCP calls and return the measured throughput.
 *
 * @param iterations - number of tool dispatches to execute
 */
export async function runBenchmark(iterations: number = ITERATIONS): Promise<{ opsPerSec: number; iterations: number }> {
  const client = new OrchidClient({ baseUrl: "http://netboxdemo.com/api", fetch: mockFetch, maxRetries: 0 });
  const tools = createMcpServer(client).tools;
  if (tools.length === 0) {
    throw new Error("MCP tool catalogue is empty");
  }
  let dispatched = 0;
  const started = performance.now();
  while (dispatched < iterations) {
    for (let i = 0; i < tools.length && dispatched < iterations; i += 1) {
      const tool = tools[i];
      const endpoint = SDK_ENDPOINTS[i];
      if (!tool || !endpoint) {
        throw new Error("MCP tool catalogue is empty");
      }
      const withPath = endpoint.path.includes("{");
      const result = await tool.handler(withPath ? { path: { id: dispatched + 1 } } : {});
      if (result.isError === true) {
        throw new Error(`dispatch failed for ${tool.name}: ${result.content[0]?.text ?? ""}`);
      }
      dispatched += 1;
    }
  }
  const elapsedMs = performance.now() - started;
  return { opsPerSec: Math.round((iterations / elapsedMs) * 1000), iterations };
}

/** Format a benchmark result as the single JSON line printed on stdout. */
export function formatResult(result: { opsPerSec: number; iterations: number }): string {
  return JSON.stringify({ opsPerSec: result.opsPerSec, iterations: result.iterations });
}

if (import.meta.main) {
  console.log(formatResult(await runBenchmark(ITERATIONS)));
}
