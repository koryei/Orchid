/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Prints a single JSON line: {"opsPerSec": number, "iterations": number}
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;

const payload = {
  value: [
    {
      id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb",
      name: "lb",
      location: "westus",
      sku: { name: "Standard" },
      properties: { provisioningState: "Succeeded" },
    },
  ],
  nextLink: "https://management.azure.com/next",
};

const fetchImpl: FetchLike = async () =>
  new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({
  fetch: fetchImpl,
  subscriptionId: "subid",
  accessToken: "bench-token",
  maxRetries: 0,
});

const server = createMcpServer(client);
const probeTool = createMcpTools(client).find(
  (tool) => tool.name === "load_balancer_probes_list"
);

if (!probeTool) {
  throw new Error("load_balancer_probes_list tool missing");
}

const options = { resourceGroupName: "rg1", loadBalancerName: "lb" } as const;

async function run(): Promise<void> {
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    if (index % 2 === 0) {
      const result = await client.listLoadBalancerProbes(options);
      if (result.value?.[0]?.name !== "lb") {
        throw new Error("unexpected SDK payload");
      }
    } else {
      const result = await probeTool.handler(options);
      if (result.isError !== undefined) {
        throw new Error("unexpected MCP error result");
      }
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 1)) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
