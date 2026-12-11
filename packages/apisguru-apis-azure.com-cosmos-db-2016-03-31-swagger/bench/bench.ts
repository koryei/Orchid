/**
 * Deterministic micro-benchmark for the SDK client and MCP dispatch path.
 *
 * Runs real dispatches (URL building, request execution against an in-process
 * fetch, MCP tool schema validation and handler invocation) and prints
 * `{"opsPerSec": N, "iterations": M}` as its last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, type McpTool } from "../src/mcp";

const ITERATIONS = 12_000;
const WARMUP = 500;

const scope = { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" };
const collectionScope = { ...scope, databaseRid: "dbRid", collectionRid: "colRid" };

const payload = JSON.stringify({ value: [{ id: "x", name: "ddb1" }] });

const mockFetch: FetchLike = async () => new Response(payload, { status: 200 });

const client = new OrchidClient({ fetch: mockFetch, accessToken: "bench-token" });
const server = createMcpServer(client);

const found = server.tools.find((entry) => entry.name === "collection_list_metrics");
if (found === undefined) {
  throw new Error("bench requires the collection_list_metrics tool");
}
const metricTool: McpTool = found;
const toolArgs = { ...collectionScope, filter: "name.value eq 'Total Requests'" };

async function dispatch(tool: McpTool, index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.getDatabaseAccount(scope);
    return;
  }
  const result = await tool.handler(toolArgs);
  if (result.isError === true) {
    throw new Error("MCP dispatch failed during benchmark");
  }
}

for (let i = 0; i < WARMUP; i += 1) {
  await dispatch(metricTool, i);
}

const startedAt = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await dispatch(metricTool, i);
}
const elapsedMs = performance.now() - startedAt;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
