/**
 * Throughput benchmark for the SDK and the MCP dispatch layer.
 *
 * Runs at least 10 000 iterations of a real round trip (client.call through a
 * stubbed fetch, plus MCP handler dispatch) and prints, as its last line,
 * `{"opsPerSec": N, "iterations": M}` so the gate can parse it.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const MIN_ITERATIONS = 10_000;

const stubFetch: FetchLike = async () =>
  new Response(JSON.stringify({ value: [{ name: "bench", id: "/subscriptions/s" }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: stubFetch, subscriptionId: "sub-bench", accessToken: "bench-token" });
const tools = createMcpTools(client);
const target = SDK_ENDPOINTS[0];
if (target === undefined) throw new Error("no endpoints");

const params: Record<string, string> = {};
for (const match of target.path.matchAll(/\{([^{}]+)\}/g)) {
  const name = match[1];
  if (name !== undefined) params[name] = name === "subscriptionId" ? "sub-bench" : "bench-value";
}

const iterations = Math.max(MIN_ITERATIONS, 10_000);

async function runSdk(): Promise<void> {
  for (let i = 0; i < iterations; i += 1) {
    await client.call(target.method, target.path, params, { query: { $top: i } });
  }
}

async function runMcp(): Promise<void> {
  const tool = tools[0];
  if (tool === undefined) throw new Error("no tools");
  for (let i = 0; i < iterations; i += 1) {
    const result = await tool.handler({ pathParams: params, query: { $top: i } });
    if (result.isError === true) throw new Error("mcp dispatch failed");
  }
}

const started = performance.now();
await runSdk();
await runMcp();
const elapsedMs = performance.now() - started;
const totalIterations = iterations * 2;
const opsPerSec = Math.round((totalIterations / elapsedMs) * 1000);

console.log(`sdk+mcp dispatches: ${totalIterations} in ${elapsedMs.toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: totalIterations }));
