/**
 * Deterministic dispatch benchmark: >= 10000 real SDK and MCP dispatches
 * against an in-process fetch mock. The last stdout line is JSON metrics.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const TOTAL_ITERATIONS = 10_000;

const BODY = '{"value":[{"name":"gw","id":"/subscriptions/s/resourceGroups/rg"}]}';

const fetchImpl: FetchLike = async (): Promise<Response> =>
  new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const PATH_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  virtualNetworkGatewayName: "gw",
  virtualNetworkGatewayConnectionName: "conn",
  localNetworkGatewayName: "lgw",
};

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchImpl, token: "bench-token", maxRetries: 0 });
  const server = createMcpServer(client);
  const tool = server.tools.find((entry) => entry.name === "virtual_network_gateways_list");
  if (!tool) {
    throw new Error("virtual_network_gateways_list tool missing");
  }

  const sdkIterations = TOTAL_ITERATIONS / 2;
  const mcpIterations = TOTAL_ITERATIONS - sdkIterations;

  let checksum = 0;
  const started = performance.now();

  for (let i = 0; i < sdkIterations; i += 1) {
    const endpoint = SDK_ENDPOINTS[i % SDK_ENDPOINTS.length];
    if (!endpoint) {
      throw new Error("empty endpoint table");
    }
    const result = await client.request(endpoint.method, endpoint.path, { path: PATH_PARAMS });
    checksum += result === undefined ? 0 : 1;
  }

  for (let i = 0; i < mcpIterations; i += 1) {
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg" });
    if (result.isError === true) {
      throw new Error("benchmark dispatch failed");
    }
    checksum += 1;
  }

  const elapsedMs = performance.now() - started;
  const iterations = sdkIterations + mcpIterations;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

  console.log(`dispatches: ${checksum}`);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
