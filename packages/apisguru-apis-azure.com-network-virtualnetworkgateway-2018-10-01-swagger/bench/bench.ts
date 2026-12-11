/**
 * Deterministic micro-benchmark of the SDK request path and MCP dispatch.
 *
 * The transport is an in-process fetch that returns a pre-built response, so
 * the measured work is URL building, header construction, payload sanitizing,
 * token resolution, response parsing and MCP schema validation.
 *
 * Run with `bun bench/bench.ts`; the last line is machine readable JSON.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 20_000;
const SUB_ID = "subid";
const RG = "rg1";
const GW = "vpngw";
const GATEWAY = { name: GW, location: "centralus", properties: { gatewayType: "Vpn" } };

const transport: FetchLike = async () => new Response(JSON.stringify(GATEWAY), { status: 200 });

const client = new OrchidClient({ fetch: transport, subscriptionId: SUB_ID, accessToken: "bench-token" });
const params = { resourceGroupName: RG, virtualNetworkGatewayName: GW };
const tools = createMcpTools(client);
const tool = tools.find((entry) => entry.name === "virtual_network_gateways_get");
if (!tool) {
  throw new Error("virtual_network_gateways_get tool missing");
}
const mcpInput = { subscriptionId: SUB_ID, resourceGroupName: RG, virtualNetworkGatewayName: GW };

/** Warm up both code paths so the measurement is not dominated by JIT. */
async function warmup(): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    await client.getVirtualNetworkGateway(params);
    await tool.handler(mcpInput);
  }
}

/** Run `iterations` dispatches and return elapsed milliseconds. */
async function measure(iterations: number): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    if (i % 2 === 0) {
      await client.getVirtualNetworkGateway(params);
    } else {
      await tool.handler(mcpInput);
    }
  }
  return performance.now() - started;
}

await warmup();
const elapsedMs = await measure(ITERATIONS);
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.log(`bench: ${ITERATIONS} SDK/MCP dispatches in ${elapsedMs.toFixed(2)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
