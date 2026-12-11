/**
 * Deterministic dispatch benchmark: real SDK requests and real MCP tool calls
 * against an in-memory fetch, reporting the last line as JSON metrics.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const RESOURCE_GROUP = "rg1";
const ENV_NAME = "env1";

const PAYLOAD = JSON.stringify({
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.TimeSeriesInsights/environments/${ENV_NAME}`,
  name: ENV_NAME,
  location: "westus",
  sku: { name: "S1", capacity: 1 },
  properties: { dataRetentionTime: "P31D", provisioningState: "Succeeded" },
});

const fetchImpl: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const ENV_BASE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, environmentName: ENV_NAME } as const;
const ENV_PARAMS = { resourceGroupName: RESOURCE_GROUP, environmentName: ENV_NAME } as const;

async function dispatchOnce(client: OrchidClient, server: ReturnType<typeof createMcpServer>, index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.environmentsGet(ENV_PARAMS);
    return;
  }
  const result = await server.callTool("environments_get", ENV_BASE);
  if (result.isError) {
    throw new Error("MCP dispatch failed");
  }
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, accessToken: "bench-token", maxRetries: 0 });
  const server = createMcpServer(client);
  for (let warmup = 0; warmup < 200; warmup += 1) {
    await dispatchOnce(client, server, warmup);
  }
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatchOnce(client, server, index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS * 1000) / elapsedMs);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
