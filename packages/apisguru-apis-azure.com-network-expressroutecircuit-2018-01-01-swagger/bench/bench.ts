/**
 * Deterministic micro-benchmark for the ExpressRoute SDK and MCP server.
 *
 * Dispatches real SDK operations and real MCP tool handlers against an
 * in-process mock transport (no sockets, no timers) so the number is stable
 * enough to compare across commits. The last stdout line is always the JSON
 * summary `{"opsPerSec": number, "iterations": number}`.
 */
import { ExpressRouteCircuitClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10000;
const WARMUP = 500;

const REF = { subscriptionId: "sub", resourceGroupName: "rg", circuitName: "er1" };
const PEERING = { ...REF, peeringName: "AzurePrivatePeering" };

const CIRCUIT_BODY = JSON.stringify({
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/er1",
  location: "brazilsouth",
  name: "er1",
  properties: { circuitProvisioningState: "Enabled", serviceProviderProvisioningState: "NotProvisioned" },
  sku: { family: "MeteredData", name: "Standard_MeteredData", tier: "Standard" },
  tags: { tag1: "value1" },
});

const mockFetch: FetchLike = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const method = init?.method ?? "GET";
  if (url.pathname.endsWith("/stats")) {
    return new Response('{"primarybytesIn":10,"primarybytesOut":20}', {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (method === "DELETE") {
    return new Response(null, { status: 204 });
  }
  if (url.pathname.endsWith("/authorizations") || url.pathname.endsWith("/peerings")) {
    return new Response('{"value":[]}', { status: 200, headers: { "Content-Type": "application/json" } });
  }
  return new Response(CIRCUIT_BODY, { status: 200, headers: { "Content-Type": "application/json" } });
};

const client = new ExpressRouteCircuitClient({ fetch: mockFetch, maxRetries: 0 });
const mcp = createMcpServer(client);

type Dispatch = () => Promise<unknown>;

const DISPATCHES: readonly Dispatch[] = [
  () => client.expressRouteCircuitsListAll("sub"),
  () => client.expressRouteCircuitsGet(REF),
  () => client.expressRouteCircuitsList("sub", "rg"),
  () => client.expressRouteCircuitsUpdateTags(REF, { tags: { a: "b" } }),
  () => client.expressRouteCircuitsGetStats(REF),
  () => client.expressRouteCircuitPeeringsList(REF),
  () => client.expressRouteCircuitPeeringsGet(PEERING),
  () => client.expressRouteCircuitsDelete(REF),
  () => mcp.callTool("express_route_circuits_get", REF),
  () => mcp.callTool("express_route_circuits_get_stats", REF),
];

async function run(iterations: number): Promise<void> {
  for (let i = 0; i < iterations; i += 1) {
    const dispatch = DISPATCHES[i % DISPATCHES.length];
    if (dispatch !== undefined) {
      await dispatch();
    }
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
