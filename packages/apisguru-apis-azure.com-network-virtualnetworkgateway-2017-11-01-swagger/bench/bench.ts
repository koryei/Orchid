/**
 * Deterministic micro-benchmark of SDK and MCP dispatch paths.
 *
 * Runs a fixed number of real dispatches against an in-process fetch stub and
 * prints `{"opsPerSec": number, "iterations": number}` as its last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const RG = { subscriptionId: "sub", resourceGroupName: "rg1" };
const CONN = { ...RG, virtualNetworkGatewayConnectionName: "conn1" };
const GW = { ...RG, virtualNetworkGatewayName: "vpngw1" };
const KEY_BODY = JSON.stringify({ value: "temp1234" });
const LIST_BODY = JSON.stringify({ value: [] });

const fetchStub: FetchLike = async (input) => {
  const url = String(input);
  const body = url.includes("/sharedkey") ? KEY_BODY : LIST_BODY;
  return new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });
};

const client = new OrchidClient({ fetch: fetchStub, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

const ITERATIONS = 10_000;

async function dispatch(index: number): Promise<void> {
  const slot = index % 4;
  if (slot === 0) {
    await client.virtualNetworkGatewaysList(RG);
  } else if (slot === 1) {
    await client.virtualNetworkGatewayConnectionsGetSharedKey(CONN);
  } else if (slot === 2) {
    await server.callTool("local_network_gateways_list", RG);
  } else {
    await server.callTool("virtual_network_gateways_get", GW);
  }
}

async function run(): Promise<void> {
  for (let i = 0; i < 500; i += 1) {
    await dispatch(i);
  }
  const start = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(i);
  }
  const elapsedMs = performance.now() - start;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
