/**
 * Deterministic micro-benchmark for the SDK dispatch path and the MCP tool path.
 *
 * Runs >= 10000 real dispatches through `OrchidClient.send` (URL building, query
 * encoding, header assembly, JSON parsing) and through an MCP tool handler, then
 * prints `{"opsPerSec": N, "iterations": M}` as its last line.
 */
import { OrchidClient } from "../src/client";
import { createMcpTools } from "../src/mcp";
import type { FetchLike } from "../src/client";
import type { McpToolResult } from "../src/mcp";

const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const ITERATIONS = 10_000;
const MCP_ITERATIONS = 2_500;
const PAYLOAD = JSON.stringify({
  id: "/subscriptions/x/resourceGroups/bench/providers/Microsoft.NotificationHubs/namespaces/bench-ns",
  location: "westus",
  name: "bench-ns",
  properties: { provisioningState: "Succeeded", status: "Active" },
});

const fetchImpl: FetchLike = async () =>
  new Response(PAYLOAD, {
    status: 200,
    headers: { "Content-Type": "application/json", "Content-Length": String(PAYLOAD.length) },
  });

const client = new OrchidClient({
  fetch: fetchImpl,
  subscriptionId: SUB_ID,
  accessToken: "bench-token",
  maxRetries: 0,
});

const params = { resourceGroupName: "bench-rg", namespaceName: "bench-ns" } as const;

const getTool = createMcpTools(client).find((tool) => tool.name === "namespaces_get");
if (!getTool) {
  throw new Error("namespaces_get tool missing");
}
const mcpHandler: (input: unknown) => Promise<McpToolResult> = getTool.handler;
const mcpInput = { subscriptionId: SUB_ID, resourceGroupName: "bench-rg", namespaceName: "bench-ns" };

async function run(): Promise<void> {
  for (let i = 0; i < 100; i += 1) {
    await client.getNamespace(params);
    await mcpHandler(mcpInput);
  }

  const sdkStarted = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.getNamespace(params, { apiVersion: i % 2 === 0 ? undefined : "2016-03-01" });
  }
  const sdkElapsed = performance.now() - sdkStarted;

  const mcpStarted = performance.now();
  for (let i = 0; i < MCP_ITERATIONS; i += 1) {
    await mcpHandler(mcpInput);
  }
  const mcpElapsed = performance.now() - mcpStarted;

  const sdkOps = (ITERATIONS / sdkElapsed) * 1000;
  const mcpOps = (MCP_ITERATIONS / mcpElapsed) * 1000;
  const iterations = ITERATIONS + MCP_ITERATIONS;
  const opsPerSec = Math.round(((sdkOps * ITERATIONS + mcpOps * MCP_ITERATIONS) / iterations) * 1000) / 1000;

  console.log(JSON.stringify({ sdkOpsPerSec: Math.round(sdkOps), mcpOpsPerSec: Math.round(mcpOps) }));
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
