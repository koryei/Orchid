/**
 * Deterministic micro-benchmark for SDK and MCP dispatch.
 *
 * Runs at least 10000 real dispatch iterations through the SDK transport (with
 * an in-memory fetch) and through the MCP tool layer (Zod schema validation
 * plus handler invocation), then prints JSON metrics.
 */
import { DirectConnectClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

/** Lower bound on the iterations reported by the benchmark. */
export const MIN_ITERATIONS = 10_000;

/** Metrics printed on the last stdout line. */
export interface BenchMetrics {
  opsPerSec: number;
  iterations: number;
}

function inMemoryFetch(): typeof globalThis.fetch {
  const impl = async (): Promise<Response> =>
    new Response(JSON.stringify({ locations: [], lags: [] }), {
      status: 200,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    });
  return impl as unknown as typeof globalThis.fetch;
}

/** Asserts the endpoint manifest is dispatchable before measuring. */
export function warmup(): void {
  for (const endpoint of SDK_ENDPOINTS) {
    if (!endpoint.path.startsWith("/#X-Amz-Target=OvertureService.")) {
      throw new Error(`unexpected endpoint path: ${endpoint.path}`);
    }
  }
}

async function benchSdk(iterations: number): Promise<number> {
  const client = new DirectConnectClient({ fetch: inMemoryFetch(), maxRetries: 0 });
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await client.describeLags({});
  }
  return performance.now() - started;
}

async function benchMcp(iterations: number): Promise<number> {
  const client = new DirectConnectClient({ fetch: inMemoryFetch(), maxRetries: 0 });
  const tool = MCP_TOOLS.find((candidate) => candidate.name === "DescribeLags");
  if (tool === undefined) {
    throw new Error("DescribeLags tool missing from MCP server");
  }
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await tool.handler({ lagId: "dxlag-bench" }, client);
  }
  return performance.now() - started;
}

/** Runs `iterations` SDK and MCP dispatches each and returns the metrics. */
export async function runBench(iterations: number = MIN_ITERATIONS): Promise<BenchMetrics> {
  warmup();
  const sdkMs = await benchSdk(iterations);
  const mcpMs = await benchMcp(iterations);
  const totalMs = sdkMs + mcpMs;
  const opsPerSec = Math.round((iterations * 2 * 1000) / totalMs);
  return { opsPerSec, iterations };
}

if (import.meta.main) {
  const metrics = await runBench();
  console.log(JSON.stringify(metrics));
}
