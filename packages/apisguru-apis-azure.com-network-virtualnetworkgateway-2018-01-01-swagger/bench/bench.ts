/**
 * Deterministic micro-benchmark for the SDK and the MCP dispatcher.
 *
 * Runs at least 10000 real dispatches (half through `requestOperation`, half
 * through an MCP tool handler) against an in-process fetch stub and prints one
 * JSON line: {"opsPerSec": N, "iterations": M}.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;
const SUB = "subid";
const RG = "rg1";
const GW = "vpngw";

const stubFetch: FetchLike = async () => new Response("{}", { status: 200 });

const client = new OrchidClient({
  baseUrl: "https://bench.local",
  fetch: stubFetch,
  maxRetries: 0,
});
const tools = createMcpTools(client);
const getTool = tools.find((tool) => tool.name === "virtual_network_gateways_get");
if (getTool === undefined) {
  throw new Error("virtual_network_gateways_get tool missing");
}

const params = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  virtualNetworkGatewayName: GW,
};

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.requestOperation("VirtualNetworkGateways_Get", params);
    return;
  }
  const result = await getTool?.handler(params);
  if (result === undefined || result.isError === true) {
    throw new Error("MCP dispatch failed during the benchmark");
  }
}

async function main(): Promise<void> {
  await dispatch(0);
  await dispatch(1);
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const seconds = elapsedMs > 0 ? elapsedMs / 1000 : 1;
  const opsPerSec = Math.round(ITERATIONS / seconds);
  process.stdout.write(`${JSON.stringify({ opsPerSec, iterations: ITERATIONS })}\n`);
}

await main();
