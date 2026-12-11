/**
 * Deterministic micro-benchmark for the ExpressRouteCircuit SDK and MCP
 * dispatch layers. Prints a single JSON line: {"opsPerSec": N, "iterations": M}.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const BENCH_CIRCUIT = {
  id: "/subscriptions/sub-id/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/circuit",
  location: "westus",
  name: "circuit",
  properties: { provisioningState: "Succeeded" },
  sku: { family: "MeteredData", name: "Standard_MeteredData", tier: "Standard" },
};

const PAYLOAD = JSON.stringify(BENCH_CIRCUIT);

/** In-memory fetch that mimics an ARM 200 response without any I/O. */
const inMemoryFetch: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const PARAMS = { subscriptionId: "sub-id", resourceGroupName: "rg1", circuitName: "circuit" };
const PEERING_PARAMS = { ...PARAMS, peeringName: "AzurePrivatePeering" };

const client = new OrchidClient({ fetch: inMemoryFetch, maxRetries: 0 });
const server = createMcpServer(client);

/** Round-robin over six real SDK/MCP dispatch paths. */
async function dispatch(index: number): Promise<void> {
  switch (index % 6) {
    case 0: {
      await client.expressRouteCircuitsGet(PARAMS);
      return;
    }
    case 1: {
      await client.expressRouteCircuitsList(PARAMS);
      return;
    }
    case 2: {
      await client.expressRouteCircuitPeeringsList(PARAMS);
      return;
    }
    case 3: {
      await client.expressRouteCircuitsGetStats(PARAMS);
      return;
    }
    case 4: {
      await server.callTool("express_route_circuit_peerings_get", PEERING_PARAMS);
      return;
    }
    default: {
      await server.callTool("express_route_circuits_get", PARAMS);
    }
  }
}

async function main(): Promise<void> {
  for (let warmup = 0; warmup < 200; warmup += 1) {
    await dispatch(warmup);
  }
  const started = performance.now();
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
    await dispatch(iteration);
  }
  const elapsedMs = Math.max(performance.now() - started, 0.001);
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
