/**
 * Deterministic micro-benchmark for the Super SIM SDK and MCP dispatch layer.
 *
 * Runs at least 10,000 real dispatches through the generic request pipeline
 * (URL building, header assembly, form encoding, body parsing) and through
 * the MCP tool handlers, then prints the throughput as a single JSON line.
 */
import { SDK_ENDPOINTS, SupersimClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

/** Throughput measured by {@link runBench}. */
export interface BenchMetrics {
  readonly opsPerSec: number;
  readonly iterations: number;
}

/** Default number of measured dispatches (>= 10,000). */
export const DEFAULT_ITERATIONS = 12_000;

const payload = JSON.stringify({ sims: [{ sid: "HS1", status: "active" }], meta: { page: 0 } });

const instantFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new SupersimClient({ fetch: instantFetch, accountSid: "AC1", authToken: "token" });
const tools = createMcpTools(client);
const server = createMcpServer(client);

const dispatch = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;

const sdkCalls: (() => Promise<unknown>)[] = SDK_ENDPOINTS.map((entry) => {
  const name = entry.operationId.charAt(0).toLowerCase() + entry.operationId.slice(1);
  const fn = dispatch[name];
  const pathParams = [...entry.path.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(() => "PA1");
  return () => {
    if (fn === undefined) {
      throw new Error(`missing method ${name}`);
    }
    return fn.apply(client, [...pathParams, {}, {}]);
  };
});

const listSimTool = tools.find((tool) => tool.name === "list_sim");
if (listSimTool === undefined) {
  throw new Error("list_sim tool missing");
}

const mcpCalls: (() => Promise<unknown>)[] = [
  () => listSimTool.handler({ PageSize: 10 }),
  () => server.callTool("fetch_sim", { Sid: "HS1" }),
  () => server.callTool("list_usage_record", { Granularity: "day" }),
];

/**
 * Dispatch SDK and MCP calls for `iterations` rounds and measure throughput.
 *
 * Every iteration performs one real SDK dispatch and one real MCP dispatch,
 * so the reported `iterations` counts SDK dispatches (>= 10,000 by default).
 */
export async function runBench(iterations: number = DEFAULT_ITERATIONS): Promise<BenchMetrics> {
  const rounds = Math.max(1, Math.trunc(iterations));
  const warmup = Math.min(300, rounds);
  for (let i = 0; i < warmup; i += 1) {
    await sdkCalls[i % sdkCalls.length]?.();
    await mcpCalls[i % mcpCalls.length]?.();
  }

  const started = performance.now();
  for (let i = 0; i < rounds; i += 1) {
    await sdkCalls[i % sdkCalls.length]?.();
    await mcpCalls[i % mcpCalls.length]?.();
  }
  const elapsedMs = Math.max(performance.now() - started, 0.001);
  return {
    opsPerSec: Math.round((rounds * 1000) / elapsedMs),
    iterations: rounds,
  };
}

if (import.meta.main) {
  const metrics = await runBench();
  console.log(JSON.stringify(metrics));
}
