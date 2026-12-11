/**
 * Deterministic micro-benchmark for the Neblio SDK and MCP dispatch layers.
 *
 * Every iteration performs a real `OrchidClient` request through an in-memory
 * fetch stub plus a real MCP tool dispatch, and the timing is measured with
 * `performance.now()` so the numbers are comparable across hosts.
 *
 * Run with `bun bench/bench.ts`. The last printed line is always
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 200;

const payload = JSON.stringify({ balance: 42, txids: ["aa", "bb"], synced: true });

const fetchStub: FetchLike = async () =>
  new Response(payload, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: fetchStub, maxRetries: 0 });
const server = createMcpServer(client);

/** One unit of work: one SDK request plus one MCP tool dispatch. */
async function iteration(): Promise<void> {
  const balance = await client.getAddressBalance("Nabcdef");
  if (balance !== 42) {
    throw new Error("unexpected balance from the in-memory stub");
  }
  const result = await server.callTool("get_sync", {});
  if (result.isError === true) {
    throw new Error("MCP dispatch failed");
  }
}

async function run(count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await iteration();
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = Math.max(performance.now() - started, 0.001);

const opsPerSec = Math.max(1, Math.round((ITERATIONS / elapsedMs) * 1000));
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
