import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const GATEWAY_PATH =
  "/subscriptions/subid/resourceGroups/testrg/providers/Microsoft.Network/virtualNetworkGateways/test-vpn-gateway-1";

const GATEWAY_BODY = JSON.stringify({
  id: GATEWAY_PATH,
  name: "test-vpn-gateway-1",
  location: "eastus",
  properties: { gatewayType: "Vpn", vpnType: "RouteBased", enableBgp: true, provisioningState: "Succeeded" },
});

const fetchImpl: FetchLike = async () =>
  new Response(GATEWAY_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const params = { subscriptionId: "subid", resourceGroupName: "testrg", virtualNetworkGatewayName: "test-vpn-gateway-1" };

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchImpl, accessToken: "benchmark-token", maxRetries: 0 });
  const server = createMcpServer(client);

  for (let i = 0; i < 200; i += 1) {
    await client.virtualNetworkGatewaysGet(params);
    await server.callTool("virtual_network_gateways_get", params);
  }

  const startedAt = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    if (i % 2 === 0) {
      await client.virtualNetworkGatewaysGet(params);
    } else {
      await server.callTool("virtual_network_gateways_get", params);
    }
  }
  const elapsedMs = performance.now() - startedAt;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
