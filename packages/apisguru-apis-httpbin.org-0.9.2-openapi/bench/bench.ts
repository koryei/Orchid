/**
 * Deterministic micro-benchmark for the httpbin SDK and MCP dispatch paths.
 *
 * Runs a fixed number of real dispatches through `HttpbinClient.request`
 * (with an in-process mock transport) interleaved with MCP tool schema
 * validation, then prints `{"opsPerSec": N, "iterations": M}` on the last line.
 */
import { HttpbinClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, type McpTool } from "../src/mcp";

/** Total dispatched operations; must stay >= 10000. */
const ITERATIONS = 12_000;
/** Iterations discarded before measurement so JIT warmup does not skew results. */
const WARMUP = 1_000;

const PAYLOAD = '{"args":{"id":"42"},"origin":"127.0.0.1","url":"https://httpbin.org/get"}';

const transport: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new HttpbinClient({ fetch: transport, maxRetries: 0, timeoutMs: 1_000 });

function firstTool(): McpTool {
  const tool = MCP_TOOLS[0];
  if (tool === undefined) {
    throw new Error("MCP tool catalogue is empty");
  }
  return tool;
}

const sampleTool = firstTool();
const toolInput = { n: 2 };

async function dispatch(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (endpoint === undefined) {
    throw new Error("SDK endpoint manifest is empty");
  }
  const path = endpoint.path.replace(/\{[^}]+\}/g, "1");
  await client.request(endpoint.method, path);
  if (index % 4 === 0) {
    const parsed = sampleTool.inputSchema.safeParse(toolInput);
    if (!parsed.success) {
      throw new Error("benchmark tool input failed validation");
    }
  }
}

async function run(count: number, offset: number): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await dispatch(offset + i);
  }
}

const startedAt = performance.now();
await run(WARMUP, 0);
const measuredAt = performance.now();
await run(ITERATIONS, WARMUP);
const elapsedMs = performance.now() - measuredAt;
const opsPerSec = elapsedMs > 0 ? Math.round((ITERATIONS / elapsedMs) * 1000) : 0;

console.log(`warmup: ${WARMUP} iterations in ${(measuredAt - startedAt).toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
