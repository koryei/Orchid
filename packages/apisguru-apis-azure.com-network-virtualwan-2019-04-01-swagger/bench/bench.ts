/**
 * Deterministic micro-benchmark for the VirtualWan SDK and MCP dispatch path.
 *
 * Every iteration performs a real SDK call (URL construction, path parameter
 * encoding, header building, JSON decode) and a real MCP tool dispatch (Zod
 * schema validation plus handler execution) against an in-memory fetch stub,
 * so the reported throughput reflects actual dispatch work rather than an
 * empty loop. The last line is machine readable JSON.
 */
import { VirtualWanClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const ITERATIONS = 12_000;
const WARMUP = 500;

const PAYLOAD = JSON.stringify({ id: "hub1", location: "West US", name: "hub1", properties: { addressPrefix: "10.0.0.0/24" } });

const client = new VirtualWanClient({
  apiVersion: "2019-04-01",
  token: "bench-token",
  maxRetries: 0,
  timeoutMs: 60_000,
  fetch: async () => new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } }),
});

const server = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.virtualHubsGet(SUB, RG, "hub1");
    return;
  }
  const result = await server.callTool("virtual_hubs_get", {
    subscriptionId: SUB,
    resourceGroupName: RG,
    virtualHubName: "hub1",
  });
  if (result.isError === true) {
    throw new Error(`MCP dispatch failed: ${result.content[0]?.text ?? "unknown"}`);
  }
}

for (let i = 0; i < WARMUP; i += 1) {
  await dispatch(i);
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await dispatch(i);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
