/**
 * Deterministic micro-benchmark for the SDK and the MCP dispatch layer.
 *
 * Runs real dispatches through `NetworkManagementClient` (URL building, header
 * hardening, JSON decoding) and through the MCP tool handlers (Zod parsing plus
 * handler execution) against an in-process fetch, then prints one JSON line.
 */
import { NetworkManagementClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;
const SUB = "subid";
const RG = "rg1";

const PAYLOAD = { value: [{ name: "vpngw", location: "centralus", properties: { vpnType: "RouteBased" } }] };

const fetchImpl: FetchLike = () =>
  Promise.resolve(
    new Response(JSON.stringify(PAYLOAD), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  );

const client = new NetworkManagementClient({ fetch: fetchImpl, accessToken: "bench-token" });
const tools = createMcpTools(client);
const listTool = tools.find((tool) => tool.name === "virtual_network_gateways_list");
const getTool = tools.find((tool) => tool.name === "virtual_network_gateways_get");

if (listTool === undefined || getTool === undefined) {
  throw new Error("benchmark requires the gateway MCP tools");
}

const listInput = { subscriptionId: SUB, resourceGroupName: RG };
const getInput = { subscriptionId: SUB, resourceGroupName: RG, virtualNetworkGatewayName: "vpngw" };

/** Run `rounds` iterations of the mixed SDK + MCP workload. */
async function run(rounds: number): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await client.listVirtualNetworkGateways(listInput);
    await client.getVirtualNetworkGateway(getInput);
    const listed = await listTool.handler(listInput);
    if (listed.isError !== undefined) {
      throw new Error("list tool failed during the benchmark");
    }
    const fetched = await getTool.handler(getInput);
    if (fetched.isError !== undefined) {
      throw new Error("get tool failed during the benchmark");
    }
  }
}

await run(200);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
