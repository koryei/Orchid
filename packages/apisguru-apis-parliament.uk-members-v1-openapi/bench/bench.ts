/**
 * Deterministic micro-benchmark for the Members API SDK + MCP dispatch paths.
 *
 * Runs real `OrchidClient` method dispatch and real `McpServer.callTool`
 * dispatch against an in-process mock transport and prints a single JSON line
 * `{"opsPerSec": number, "iterations": number}` on the last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

/** Default number of SDK+MCP dispatch pairs measured by the benchmark. */
export const DEFAULT_ITERATIONS = 12_000;

const body = JSON.stringify({ value: { id: 1, nameDisplayAs: "A Member" } });

const fetchImpl: FetchLike = async () =>
  new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });

/** Benchmark result printed as JSON by the CLI entry point. */
export interface BenchResult {
  readonly opsPerSec: number;
  readonly iterations: number;
}

/**
 * Measure `iterations` SDK dispatches plus `iterations` MCP tool dispatches
 * against a mock transport and return the combined throughput.
 */
export async function runBench(iterations: number = DEFAULT_ITERATIONS): Promise<BenchResult> {
  if (!Number.isInteger(iterations) || iterations <= 0) {
    throw new Error("iterations must be a positive integer");
  }
  const client = new OrchidClient({ fetch: fetchImpl });
  const server = createMcpServer(client);

  const dispatch = async (index: number): Promise<void> => {
    const id = (index % 900) + 1;
    const member = await client.getMember(id);
    if (member.value === undefined) {
      throw new Error("SDK dispatch returned no member");
    }
    const result = await server.callTool("get_member", { id });
    if (result.isError === true) {
      throw new Error("MCP dispatch failed");
    }
  };

  await dispatch(0);
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const operations = iterations * 2;
  const opsPerSec = elapsedMs > 0 ? Math.round((operations / elapsedMs) * 1000) : operations;
  return { opsPerSec, iterations: operations };
}

if (import.meta.main) {
  const configured = Number(process.env.BENCH_ITERATIONS ?? DEFAULT_ITERATIONS);
  const result = await runBench(configured);
  process.stdout.write(`${JSON.stringify(result)}\n`);
}
