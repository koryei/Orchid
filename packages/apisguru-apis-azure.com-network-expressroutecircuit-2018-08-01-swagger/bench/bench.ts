/**
 * Deterministic micro-benchmark for the ExpressRoute Circuit SDK and MCP dispatch.
 *
 * Every iteration performs a real SDK request (URL building, path expansion,
 * header construction, retry bookkeeping) against an in-process fetch stub, and
 * every tenth iteration also dispatches a real MCP tool handler through its Zod
 * schema. The last line printed is the machine-readable metrics object.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const CIRCUIT = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/c1",
  location: "westus",
  name: "c1",
  properties: { circuitProvisioningState: "Enabled", provisioningState: "Succeeded" },
};

const payload = JSON.stringify(CIRCUIT);

const fetchStub: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchStub, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

const params = { subscriptionId: "sub", resourceGroupName: "rg1", circuitName: "c1" };

async function run(): Promise<void> {
  // Warm-up keeps the measurement out of the JIT cold path.
  for (let warm = 0; warm < 100; warm += 1) {
    await client.expressRouteCircuitsGet(params);
  }

  let dispatches = 0;
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await client.expressRouteCircuitsGet(params);
    dispatches += 1;
    if (index % 10 === 0) {
      const result = await server.callTool("express_route_circuits_get", params);
      if (result.isError === true) {
        throw new Error("MCP dispatch failed during benchmark");
      }
      dispatches += 1;
    }
    if (index % 100 === 0) {
      client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/expressRouteCircuits", {
        "api-version": "2018-08-01",
      });
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((dispatches / Math.max(elapsedMs, 0.001)) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: dispatches }));
}

await run();
