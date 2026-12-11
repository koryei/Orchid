/**
 * Deterministic micro-benchmark for the NetApp SDK/MCP dispatch path.
 *
 * Runs >= 10000 real dispatches (URL building, header assembly, MCP tool
 * lookup and Zod validation) against an in-memory fetch double and prints
 * `{"opsPerSec": number, "iterations": number}` on the last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB_ID = "D633CC2E-722B-4AE1-B636-BBD9E4C60ED9";
const RESOURCE_GROUP = "myRG";
const ACCOUNT = "account1";
const POOL = "pool1";
const VOLUME = "volume1";

const ITERATIONS = 12_000;

const POOL_BODY = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.NetApp/netAppAccounts/${ACCOUNT}/capacityPools/${POOL}`,
  location: "eastus",
  name: `${ACCOUNT}/${POOL}`,
  properties: { provisioningState: "Succeeded", serviceLevel: "Premium", size: 4398046511104 },
  type: "Microsoft.NetApp/netAppAccounts/capacityPools",
};

const POOL_SCOPE = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT, poolName: POOL };

const fetchDouble: FetchLike = async () =>
  new Response(JSON.stringify(POOL_BODY), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchDouble, subscriptionId: SUB_ID, accessToken: "bench-token" });
  const server = createMcpServer(client);

  // Warm-up keeps the measured window free of first-call JIT noise.
  for (let index = 0; index < 200; index += 1) {
    client.buildUrl("/subscriptions/{subscriptionId}/pools/{poolName}", POOL_SCOPE, { "api-version": "2019-10-01" });
    await client.getPool(POOL_SCOPE);
    await server.callTool("netapp_pools_get", POOL_SCOPE);
  }

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    client.buildUrl("/subscriptions/{subscriptionId}/pools/{poolName}", POOL_SCOPE, { "api-version": "2019-10-01" });
    await client.getPool(POOL_SCOPE);
    await server.callTool("netapp_pools_get", POOL_SCOPE);
  }
  const elapsedMs = performance.now() - started;
  const dispatches = ITERATIONS * 3;
  const opsPerSec = elapsedMs > 0 ? (dispatches / elapsedMs) * 1000 : 0;

  console.log(JSON.stringify({ opsPerSec: Math.round(opsPerSec), iterations: dispatches }));
}

await main();
