/**
 * Deterministic micro-benchmark of SDK + MCP dispatch throughput.
 *
 * Runs at least 10000 real dispatches (SDK request pipeline against an
 * in-memory fetch, plus MCP tool schema validation and handlers) and prints
 * the measured rate as JSON on the last line.
 */
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const payload = JSON.stringify({ data: { symbol: "BADGER-1" }, meta: { total: 1, page: 1, limit: 10 } });

const fetchImpl = async (): Promise<Response> =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, token: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

async function run(): Promise<number> {
  let completed = 0;
  const started = Bun.nanoseconds();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.getMyAgent();
    await client.getShipCooldown("BADGER-1");
    const sdkResult = await server.callTool("get_my_ship", { shipSymbol: "BADGER-1" });
    if (sdkResult.isError === true) {
      throw new Error("MCP dispatch failed during benchmark");
    }
    const rejected = await server.callTool("get_my_ship", { shipSymbol: "" });
    if (rejected.isError !== true) {
      throw new Error("MCP schema validation failed during benchmark");
    }
    completed += 1;
  }
  const elapsedNs = Bun.nanoseconds() - started;
  const opsPerSec = Math.round((completed / elapsedNs) * 1e9);
  return opsPerSec;
}

const opsPerSec = await run();
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
