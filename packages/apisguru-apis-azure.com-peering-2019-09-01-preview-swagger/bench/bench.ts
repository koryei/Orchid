import { PeeringClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, type McpTool } from "../src/mcp";

/**
 * Deterministic micro-benchmark for the Azure Peering SDK and MCP dispatch.
 *
 * Runs at least 10000 real dispatches (SDK request round-trip plus MCP tool
 * schema validation and handler execution) against an in-process fetch and
 * prints the measured throughput as the last stdout line.
 */
const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "MyResourceGroup";
const ITERATIONS = 12_000;
const WARMUP = 500;

const PAYLOAD = JSON.stringify({ value: [{ name: "Microsoft.Peering/peerings/read" }] });

const fakeFetch: FetchLike = async (): Promise<Response> =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = createClient({ fetch: fakeFetch, token: "bench-token" });
const server = createMcpServer(client);
const found = server.tools.find((tool) => tool.name === "peerings_get");

if (found === undefined) {
  throw new Error("peerings_get tool missing");
}

const peeringsGet: McpTool = found;

async function round(): Promise<void> {
  await client.listOperations();
  await peeringsGet.handler({
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    peeringName: "MyPeering",
  });
}

async function bench(): Promise<number> {
  for (let i = 0; i < WARMUP; i += 1) {
    await round();
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await round();
  }
  const elapsedMs = performance.now() - started;
  const dispatches = ITERATIONS * 2;
  return Math.round((dispatches / elapsedMs) * 1000);
}

const opsPerSec = await bench();
console.log(
  `bench: ${opsPerSec} dispatches/sec over ${ITERATIONS * 2} dispatches (` +
    `${new PeeringClient().baseUrl})`
);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
