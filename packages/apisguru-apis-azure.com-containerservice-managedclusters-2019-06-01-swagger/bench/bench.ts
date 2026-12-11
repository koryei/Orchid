/**
 * Deterministic micro-benchmark: real SDK request dispatch and MCP tool
 * dispatch against an in-memory fetch, printing machine-readable metrics on
 * the last line of stdout.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;

const RESPONSE_BODY = JSON.stringify({
  id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1",
  location: "location1",
  name: "clustername1",
  properties: { kubernetesVersion: "1.9.6", provisioningState: "Succeeded" },
});

const fetchImpl: FetchLike = async () =>
  new Response(RESPONSE_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const CLUSTER_BASE = { subscriptionId: "subid1", resourceGroupName: "rg1", resourceName: "clustername1" };

async function run(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token", maxRetries: 0 });
  const getTool = createMcpTools(client).find((entry) => entry.name === "managed_clusters_get");
  if (getTool === undefined) {
    throw new Error("managed_clusters_get tool missing");
  }

  const warm = await client.managedClustersGet(CLUSTER_BASE);
  const warmTool = await getTool.handler(CLUSTER_BASE);
  if (warm.name !== "clustername1" || warmTool.isError !== undefined) {
    throw new Error("benchmark warmup produced an unexpected result");
  }

  const iterations = ITERATIONS;
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    if (index % 2 === 0) {
      await client.managedClustersGet(CLUSTER_BASE);
    } else {
      await getTool.handler(CLUSTER_BASE);
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
