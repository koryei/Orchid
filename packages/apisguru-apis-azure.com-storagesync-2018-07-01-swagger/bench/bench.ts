/**
 * Deterministic micro-benchmark for the Storage Sync SDK and MCP dispatch.
 *
 * Every iteration performs a real dispatch: even iterations call an MCP tool
 * (Zod validation + handler + SDK request), odd iterations call the SDK client
 * directly. The last printed line is the machine-readable metric consumed by
 * the milestone gate.
 */
import { StorageSyncClient, type FetchLike, type ScopeParams } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const jsonFetch: FetchLike = async () =>
  new Response('{"value":[{"name":"op"}]}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const scope: ScopeParams = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "bench-resource-group",
  storageSyncServiceName: "bench-storage-sync-service",
};

const client = new StorageSyncClient({ fetch: jsonFetch, token: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

let dispatched = 0;
const startedAt = performance.now();

for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
  if (iteration % 2 === 0) {
    const result = await server.callTool("sync_groups_get", {
      ...scope,
      syncGroupName: "bench-sync-group",
    });
    if (result.isError === true) {
      throw new Error("MCP dispatch failed");
    }
  } else {
    const workflows = await client.listWorkflows(scope);
    if (workflows.value === undefined) {
      throw new Error("SDK dispatch failed");
    }
  }
  dispatched += 1;
}

const elapsedMs = performance.now() - startedAt;
const opsPerSec = Math.round((dispatched / elapsedMs) * 1000);

console.log(`dispatched ${dispatched} SDK/MCP calls in ${elapsedMs.toFixed(1)} ms`);
console.log(JSON.stringify({ opsPerSec, iterations: dispatched }));
