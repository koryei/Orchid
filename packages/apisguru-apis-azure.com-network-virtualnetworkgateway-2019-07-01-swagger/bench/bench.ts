import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const GATEWAY = "vpngw";
const ITERATIONS = 10_000;
const WARMUP = 500;

const payload = JSON.stringify({ value: [{ name: GATEWAY, properties: { vpnType: "RouteBased" } }] });

/** In-process Web Standard response factory: no sockets, real Response objects. */
const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB });

function tool(name: string): McpTool {
  const found = createMcpTools(client).find((entry) => entry.name === name);
  if (!found) throw new Error(`bench requires the MCP tool ${name}`);
  return found;
}

const getTool = tool("virtual_network_gateways_get");
const listTool = tool("virtual_network_gateways_list");
const params = { resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY };

/** One mixed SDK + MCP dispatch iteration. */
async function dispatch(): Promise<void> {
  const sdk = await client.getVirtualNetworkGateway(params);
  if (sdk.name !== GATEWAY) throw new Error("unexpected SDK payload");
  const detail = await getTool.handler(params);
  if (detail.isError) throw new Error("unexpected MCP error");
  const list = await listTool.handler({ resourceGroupName: RG });
  if (list.isError) throw new Error("unexpected MCP error");
}

async function main(): Promise<void> {
  for (let i = 0; i < WARMUP; i += 1) {
    await dispatch();
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
