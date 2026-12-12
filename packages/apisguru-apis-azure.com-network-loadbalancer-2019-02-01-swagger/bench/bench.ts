/**
 * Dispatch benchmark: measures real SDK call throughput (URL building, path
 * filling, header assembly, JSON decoding) against an in-process fetch.
 *
 * Run with `bun bench/bench.ts`. The last line is machine readable:
 * {"opsPerSec": N, "iterations": M}
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 500;

const BODY = JSON.stringify({
  value: [
    {
      name: "lb",
      location: "westus",
      properties: { provisioningState: "Succeeded" },
    },
  ],
});

const fetchImpl: FetchLike = () => Promise.resolve(new Response(BODY, { status: 200 }));

const BASE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  loadBalancerName: "lb",
};

async function run(iterations: number): Promise<void> {
  const client = new OrchidClient({ fetch: fetchImpl });
  const server = createMcpServer(client);
  for (let i = 0; i < iterations; i += 1) {
    await client.probes.list(BASE);
    await client.backendAddressPools.get({ ...BASE, backendAddressPoolName: "be" });
    await server.callTool("load_balancer_probes_get", { ...BASE, probeName: "probe" });
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;
const dispatches = ITERATIONS * 3;
const opsPerSec = Math.round(dispatches / (elapsedMs / 1000));

console.log(`dispatches: ${dispatches} in ${elapsedMs.toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: dispatches }));
