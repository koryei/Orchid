/**
 * Deterministic micro-benchmark of the SDK/MCP dispatch path.
 *
 * Runs at least 10000 real dispatches against an in-process fetch double and
 * prints, as its last line, `{"opsPerSec": N, "iterations": M}`.
 */
import { BalancePlatformClient } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 10_000;

const payload = JSON.stringify({ id: "BP1", status: "Active" });

const fetchDouble = (async (): Promise<Response> =>
  new Response(payload, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

async function main(): Promise<void> {
  const client = new BalancePlatformClient({
    fetch: fetchDouble,
    baseUrl: "https://balanceplatform-api-test.adyen.com/bcl/v1",
    maxRetries: 0,
  });

  // Warm up so the measured loop does not include JIT compilation.
  for (let index = 0; index < 200; index += 1) {
    await client.getBalancePlatform("BP1");
    await callTool("getBalancePlatform", { id: "BP1" }, client);
  }

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await client.getBalancePlatform("BP1");
    await callTool("getBalancePlatform", { id: "BP1" }, client);
  }
  const elapsedMs = performance.now() - started;

  const iterations = ITERATIONS * 2;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 1)) * 1000);

  process.stdout.write(`${JSON.stringify({ opsPerSec, iterations })}\n`);
}

await main();
