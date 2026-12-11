/**
 * Deterministic micro-benchmark: dispatches real SDK calls and MCP tool calls
 * against an in-memory fetch implementation and prints JSON metrics.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const PAYLOAD = JSON.stringify({ creditBalance: 12.5, links: [] });

const fetchImpl: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, baseUrl: "https://www.zoomconnect.com/app", maxRetries: 0 });
const mcp = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  if (index % 3 === 0) {
    await client.getBalance();
    return;
  }
  if (index % 3 === 1) {
    await client.sendSms({ recipientNumber: "+27820000000", message: "bench" });
    return;
  }
  await mcp.callTool("get_balance", {});
}

async function main(): Promise<void> {
  await dispatch(0);

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
