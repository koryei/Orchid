/**
 * Deterministic micro-benchmark for the Ecwid SDK and MCP dispatch path.
 *
 * Runs at least 10000 real dispatches (SDK request building plus MCP tool
 * schema validation) and prints `{"opsPerSec": number, "iterations": number}`
 * as its last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const ITERATIONS = 12_000;

const fixedResponse = new Response(JSON.stringify({ valid: true, id: 1 }), {
  status: 200,
  headers: { "Content-Type": "application/json" },
});

const countingFetch: FetchLike = async () => fixedResponse.clone();

const client = new OrchidClient({ fetch: countingFetch, baseDelayMs: 0, maxRetries: 0 });
const pingTool = MCP_TOOLS.find((entry) => entry.name === "ping");
const ordersTool = MCP_TOOLS.find((entry) => entry.name === "orders_get");

async function dispatch(index: number): Promise<void> {
  if (index % 3 === 0) {
    await client.getPing();
    return;
  }
  if (index % 3 === 1) {
    await pingTool?.handler({});
    return;
  }
  await ordersTool?.inputSchema.safeParse({ id: String(index) });
  await client.getOrderById(String(index));
}

async function main(): Promise<void> {
  for (let warmup = 0; warmup < 500; warmup += 1) {
    await dispatch(warmup);
  }
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
