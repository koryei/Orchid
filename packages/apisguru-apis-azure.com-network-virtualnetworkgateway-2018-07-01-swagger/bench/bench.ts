/**
 * Deterministic micro-benchmark for the SDK transport and MCP dispatch layers.
 *
 * The fetch implementation is an in-process stub so the measurement covers the
 * URL building, header assembly, retry loop, body parsing and the Zod-validated
 * MCP tool dispatch, without any network noise.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SDK_ITERATIONS = 10_000;
const MCP_ITERATIONS = 2_000;

const PAYLOAD = JSON.stringify({
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/virtualNetworkGateways/vpngw",
  name: "vpngw",
  location: "centralus",
  properties: { gatewayType: "Vpn", vpnType: "RouteBased" },
});

const stubFetch: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({
  baseUrl: "https://management.azure.com",
  accessToken: "bench-token",
  fetch: stubFetch,
});

const server = createMcpServer(client);

const params = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  virtualNetworkGatewayName: "vpngw",
};

async function runSdk(): Promise<void> {
  for (let index = 0; index < SDK_ITERATIONS; index += 1) {
    const result = await client.virtualNetworkGatewaysGet(params);
    if (result.name !== "vpngw") {
      throw new Error("unexpected SDK response");
    }
  }
}

async function runMcp(): Promise<void> {
  for (let index = 0; index < MCP_ITERATIONS; index += 1) {
    const result = await server.callTool("gateways_get", params);
    if (result.isError === true) {
      throw new Error("unexpected MCP error");
    }
  }
}

const started = performance.now();
await runSdk();
await runMcp();
const elapsedMs = performance.now() - started;

const iterations = SDK_ITERATIONS + MCP_ITERATIONS;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
