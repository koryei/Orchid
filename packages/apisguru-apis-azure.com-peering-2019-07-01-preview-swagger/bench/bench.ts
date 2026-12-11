/**
 * Deterministic micro-benchmark of the real SDK and MCP dispatch paths.
 *
 * Every iteration performs one SDK request through the generic transport and
 * one MCP tool invocation (Zod validation + handler) against an in-process
 * fetch that answers instantly, so the numbers reflect dispatch overhead.
 */
import { PeeringClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const responder: FetchLike = async () =>
  new Response(JSON.stringify({ name: "benchmark", value: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new PeeringClient({ fetch: responder, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);
const params = { subscriptionId: "sub", resourceGroupName: "rg", peeringName: "peering" };

async function run(): Promise<number> {
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await client.peeringsGet(params);
    await server.callTool("peerings_get", params);
  }
  const elapsedMs = performance.now() - started;
  const iterations = ITERATIONS * 2;
  return Math.round(iterations / (elapsedMs / 1000));
}

const opsPerSec = await run();
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS * 2 }));
