import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const scope = { subscriptionId: "subid", resourceGroupName: "rg1", virtualNetworkName: "vnet1" };
const subnetScope = { ...scope, subnetName: "subnet1" };

const payload = new TextEncoder().encode(
  JSON.stringify({
    value: [{ name: "vnet1", id: "id", location: "eastus", properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } } }],
  })
);

const inMemoryFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: inMemoryFetch, accessToken: "bench-token" });
const server = createMcpServer(client);

async function dispatchAll(index: number): Promise<void> {
  await client.virtualNetworksList(scope);
  await client.virtualNetworksGet(scope, { expand: "subnets" });
  await client.subnetsGet(subnetScope);
  await client.virtualNetworksCheckIpAddressAvailability(scope, { ipAddress: `10.0.1.${index % 250}` });
  await server.callTool("subnets_list", { ...scope });
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatchAll(index);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS * 1000) / Math.max(elapsedMs, 0.001));

console.log(
  JSON.stringify({
    opsPerSec,
    iterations: ITERATIONS,
    dispatches: ITERATIONS * 5,
    elapsedMs: Math.round(elapsedMs),
  })
);
