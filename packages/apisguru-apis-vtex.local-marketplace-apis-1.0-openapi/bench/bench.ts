/**
 * Dispatch benchmark for the VTEX Marketplace SDK and MCP server.
 *
 * Every iteration really sends one request through `OrchidClient` (URL
 * building, guards, header writing, JSON parsing) and every fourth iteration
 * also dispatches the matching MCP tool, so the number reflects real work
 * rather than a cached no-op. The last printed line is machine readable:
 * `{"opsPerSec": N, "iterations": M}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const fetchImpl: FetchLike = async () =>
  new Response('{"ok":true,"items":[]}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

async function main(): Promise<void> {
  const client = new OrchidClient({
    fetch: fetchImpl,
    accountName: "acme",
    appKey: "bench-key",
    appToken: "bench-token",
    maxRetries: 0,
  });
  const server = createMcpServer(client);

  // Warm up so the first iteration does not pay for JIT compilation.
  for (let i = 0; i < 200; i += 1) {
    await client.getSeller({ sellerId: `warm-${i}` });
    await server.callTool("get_seller", { sellerId: `warm-${i}` });
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const id = `seller-${i}`;
    await client.getSeller({ sellerId: id, sc: "1" });
    await client.listSellerCommissions({ sellerId: id });
    if (i % 2 === 0) {
      await server.callTool("get_seller", { sellerId: id });
    }
    if (i % 4 === 0) {
      await server.callTool("list_seller_commissions", { sellerId: id });
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  console.log(`dispatched ${ITERATIONS} iterations in ${elapsedMs.toFixed(1)} ms`);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
