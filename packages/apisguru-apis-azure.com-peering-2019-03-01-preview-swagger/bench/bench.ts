/**
 * Dispatch benchmark for the Peering SDK and MCP server.
 *
 * Runs a fixed number of real dispatches (SDK method + MCP tool handler) against
 * an in-process fetch stub and prints `{"opsPerSec": N, "iterations": M}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rgName";
const PEERING_NAME = "peeringName";

const PEERING_BODY = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Peering/peerings/${PEERING_NAME}`,
  name: PEERING_NAME,
  type: "Microsoft.Peering/peerings",
  kind: "Exchange",
  location: "eastus",
  sku: { family: "Exchange", name: "Basic_Exchange_Free", size: "Free", tier: "Basic" },
  properties: { peeringLocation: "Seattle", provisioningState: "Succeeded" },
  tags: { env: "bench" },
};

const PAYLOAD = JSON.stringify(PEERING_BODY);

const fetchStub: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({
  fetch: fetchStub,
  subscriptionId: SUBSCRIPTION,
  token: "bench-token",
  maxRetries: 0,
});

const server = createMcpServer(client);
const tool = server.listTools().find((entry) => entry.name === "peerings_get");
if (!tool) {
  throw new Error("peerings_get tool missing");
}

const toolInput = { resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME };

async function dispatch(): Promise<void> {
  const read = await client.peeringsGet({ resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME });
  if (read.name !== PEERING_NAME) {
    throw new Error("unexpected SDK payload");
  }
  const result = await server.callTool("peerings_get", toolInput);
  if (result.isError || result.content[0]?.text.length === 0) {
    throw new Error("unexpected MCP result");
  }
}

async function warmup(): Promise<void> {
  for (let i = 0; i < 100; i += 1) {
    await dispatch();
  }
}

async function main(): Promise<void> {
  await warmup();
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(`dispatch benchmark: ${ITERATIONS} iterations in ${elapsedMs.toFixed(1)} ms`);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
