import { VirtualNetworkGatewayClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const GW = "vpngw";
const CONN = "connS2S";
const ITERATIONS = 20_000;

const payload = JSON.stringify({ value: [{ name: "bench" }], nextLink: "https://management.azure.com/next" });

const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new VirtualNetworkGatewayClient({ fetch: fetchImpl, token: "bench-token", maxRetries: 0 });

const tools = createMcpTools(client);
const server = createMcpServer(client);

const toolByName = new Map(tools.map((tool) => [tool.name, tool]));
const getGatewayTool = toolByName.get("virtual_network_gateways_get");
const listConnectionsTool = toolByName.get("connections_list");
if (getGatewayTool === undefined || listConnectionsTool === undefined) {
  throw new Error("benchmark requires the gateway get and connections list MCP tools");
}

const gatewayInput = { subscriptionId: SUB, resourceGroupName: RG, virtualNetworkGatewayName: GW };
const connectionsInput = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  virtualNetworkGatewayConnectionName: CONN,
};

interface Lane {
  readonly weight: number;
  readonly run: () => Promise<unknown>;
}

// Weighted mix over real SDK and MCP dispatch paths (each iteration awaits one lane).
const lanes: readonly Lane[] = [
  { weight: 8, run: () => client.listGateways(SUB, RG) },
  { weight: 4, run: () => client.getGateway(SUB, RG, GW) },
  { weight: 4, run: () => getGatewayTool.handler(gatewayInput) },
  { weight: 2, run: () => listConnectionsTool.handler(connectionsInput) },
  { weight: 2, run: () => server.callTool("virtual_network_gateways_get", gatewayInput) },
];

const cycle: readonly (() => Promise<unknown>)[] = lanes.flatMap((lane) =>
  Array.from({ length: lane.weight }, () => lane.run)
);

async function main(): Promise<void> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const lane = cycle[i % cycle.length];
    if (lane === undefined) throw new Error("benchmark lane cycle is empty");
    await lane();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS * 1000) / Math.max(elapsedMs, 0.001));
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
