/**
 * Deterministic micro-benchmark for the ExpressRouteCircuit SDK + MCP dispatch.
 *
 * Runs a fixed number of real dispatch iterations through the SDK request
 * pipeline (URL building, header assembly, retry loop, JSON parsing) and the
 * MCP tool layer (Zod validation + handler wiring), then prints a single JSON
 * line: {"opsPerSec": number, "iterations": number}.
 *
 * Usage: bun bench/bench.ts [iterations]
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const DEFAULT_ITERATIONS = 10_000;

const STATS_BODY = JSON.stringify({
  primarybytesIn: 537408,
  primarybytesOut: 44032550,
  secondarybytesIn: 0,
  secondarybytesOut: 39002500,
});

/** Zero-latency in-memory transport so the benchmark measures dispatch cost. */
const fetchImpl: FetchLike = async () =>
  new Response(STATS_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token", maxRetries: 0 });

function requireTool(name: string): McpTool {
  const tool = createMcpTools(client).find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`${name} tool missing`);
  }
  return tool;
}

const statsTool = requireTool("express_route_circuits_get_stats");

const params = { subscriptionId: "sub", resourceGroupName: "rg1", circuitName: "circuitName" };

async function run(iterations: number): Promise<{ opsPerSec: number; iterations: number }> {
  const warmup = Math.min(1_000, iterations);
  for (let i = 0; i < warmup; i += 1) {
    await client.expressRouteCircuitsGetStats(params);
    await statsTool.handler(params);
  }

  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await client.expressRouteCircuitsGetStats(params);
    await statsTool.handler(params);
  }
  const elapsedMs = performance.now() - started;
  const elapsedSeconds = elapsedMs / 1000;
  return {
    opsPerSec: Math.round((iterations * 2) / (elapsedSeconds === 0 ? 1e-6 : elapsedSeconds)),
    iterations,
  };
}

const requested = Number(process.argv[2] ?? DEFAULT_ITERATIONS);
const iterations = Number.isFinite(requested) && requested >= DEFAULT_ITERATIONS ? Math.floor(requested) : DEFAULT_ITERATIONS;

const result = await run(iterations);
console.log(JSON.stringify(result));
