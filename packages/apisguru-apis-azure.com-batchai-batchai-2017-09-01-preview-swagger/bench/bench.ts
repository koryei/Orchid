/**
 * Deterministic micro-benchmark over real SDK and MCP dispatch paths.
 * Prints `{"opsPerSec": number, "iterations": number}` as the last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const ITERATIONS = 10_000;
const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RG = "bench_rg";
const CLUSTER = "bench_cluster";

const payload = JSON.stringify({ id: CLUSTER, name: CLUSTER, location: "eastus" });

const fetchImpl: FetchLike = () =>
  Promise.resolve(
    new Response(payload, {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  );

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token", maxRetries: 0 });
const params = { subscriptionId: SUB_ID, resourceGroupName: RG, clusterName: CLUSTER };

const toolFor = (operationId: string): McpTool => {
  const tool = createMcpTools(client).find((entry) => entry.operationId === operationId);
  if (!tool) {
    throw new Error(`bench requires the ${operationId} MCP tool`);
  }
  return tool;
};

const clusterTool = toolFor("Clusters_Get");
const operationsTool = toolFor("Operations_List");

const dispatch = async (index: number): Promise<void> => {
  if (index % 2 === 0) {
    const cluster = await client.clustersGet(params);
    if (cluster.name !== CLUSTER) {
      throw new Error("unexpected SDK payload");
    }
    return;
  }
  const result = await clusterTool.handler(params);
  if (result.isError) {
    throw new Error("unexpected MCP error result");
  }
};

for (let i = 0; i < 100; i += 1) {
  await dispatch(i);
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await dispatch(i);
}
const elapsedMs = performance.now() - started;

const operationsResult = await operationsTool.handler({});
if (operationsResult.isError) {
  throw new Error("operations_list dispatch failed");
}

const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
