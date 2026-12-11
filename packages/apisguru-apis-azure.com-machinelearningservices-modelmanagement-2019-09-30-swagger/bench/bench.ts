/**
 * Deterministic micro-benchmark for the SDK request pipeline and the MCP
 * dispatch layer. Runs >= 10000 iterations and prints a single JSON line:
 * `{"opsPerSec": N, "iterations": M}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const SCOPE = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroup: "bench-rg",
  workspace: "bench-ws",
};

const payload = JSON.stringify({ value: [{ name: "asset-1", id: "asset-1:1" }] });
const encoder = new TextEncoder();

/** Zero-allocation-ish in-memory transport so the benchmark measures SDK work. */
const fetchImpl: FetchLike = async () =>
  new Response(encoder.encode(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: fetchImpl, ...SCOPE });
const server = createMcpServer(client);

async function run(): Promise<{ opsPerSec: number; iterations: number }> {
  for (let i = 0; i < 200; i += 1) {
    await client.listAssets({ count: i });
    await server.callTool("assets_list_query", { count: i });
  }

  const iterations = ITERATIONS;
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    if (i % 2 === 0) {
      await client.listAssets({ name: `asset-${i}`, count: 10, skipToken: "tok" });
    } else {
      await server.callTool("assets_list_query", { name: `asset-${i}`, count: 10 });
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = elapsedMs > 0 ? (iterations / elapsedMs) * 1000 : iterations;
  return { opsPerSec: Math.round(opsPerSec), iterations };
}

run().then((metrics) => {
  console.log(JSON.stringify(metrics));
});
