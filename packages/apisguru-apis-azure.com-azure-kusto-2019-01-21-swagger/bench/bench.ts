/**
 * Deterministic micro-benchmark for the Kusto SDK and MCP dispatch layer.
 *
 * Runs a fixed number of real client/MCP dispatches against an in-memory mock
 * transport and prints `{"opsPerSec": N, "iterations": M}` as the last line.
 */

import { KustoClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "kustorptest";
const CLUSTER = "KustoClusterRPTest4";
const DATABASE = "KustoDatabase8";

const ITERATIONS = 12_000;
const WARMUP = 500;

const RESPONSES: Readonly<Record<string, unknown>> = {
  clusters: { value: [{ id: "cluster-1", name: CLUSTER, location: "westus", sku: { name: "L8", tier: "Standard" } }] },
  databases: { value: [{ name: DATABASE, properties: { softDeletePeriod: "P1D" } }] },
  operations: { value: [{ name: "Microsoft.Kusto/clusters/read" }] },
};

const fetchImpl: FetchLike = async (input) => {
  const url = String(input);
  const body = url.includes("/databases")
    ? RESPONSES.databases
    : url.includes("/clusters")
      ? RESPONSES.clusters
      : RESPONSES.operations;
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new KustoClient({ fetch: fetchImpl, timeoutMs: 60_000 });
const tools = createMcpTools(client);
const clusterListTool = tools.find((tool) => tool.name === "clusters_list");
const databaseGetTool = tools.find((tool) => tool.name === "databases_get");

if (!clusterListTool || !databaseGetTool) {
  throw new Error("benchmark tools missing from the MCP catalogue");
}

async function sdkDispatch(): Promise<void> {
  await client.call("Clusters_List", { subscriptionId: SUBSCRIPTION });
  await client.call("Databases_Get", {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    clusterName: CLUSTER,
    databaseName: DATABASE,
  });
}

async function mcpDispatch(): Promise<void> {
  await clusterListTool?.handler({ subscriptionId: SUBSCRIPTION });
  await databaseGetTool?.handler({
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    clusterName: CLUSTER,
    databaseName: DATABASE,
  });
}

async function runBatch(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    if (index % 2 === 0) {
      await sdkDispatch();
    } else {
      await mcpDispatch();
    }
  }
}

await runBatch(WARMUP);

const started = performance.now();
await runBatch(ITERATIONS);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
