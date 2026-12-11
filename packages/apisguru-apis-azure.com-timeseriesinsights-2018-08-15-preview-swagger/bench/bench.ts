/**
 * Deterministic micro-benchmark for real SDK and MCP dispatch.
 *
 * Every iteration performs one MCP tool call that validates its strict Zod
 * input schema and dispatches through the SDK client to an in-process mock
 * fetch, so the measured throughput covers the full request pipeline.
 *
 * Prints `{"opsPerSec": N, "iterations": M}` as its last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const ITERATIONS = 20_000;
const WARMUP = 1_000;
const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RG = "rg1";
const ENV_NAME = "env1";

const BODY = JSON.stringify({
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.TimeSeriesInsights/environments/${ENV_NAME}`,
  kind: "Standard",
  location: "West US",
  name: ENV_NAME,
  sku: { capacity: 1, name: "S1" },
});

const mockFetch: FetchLike = async () =>
  new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ baseUrl: "https://management.azure.com", fetch: mockFetch, subscriptionId: SUB_ID });
const tools = createMcpTools(client);
const found: McpTool | undefined = tools.find((entry) => entry.name === "environments_get");
if (!found) {
  throw new Error("environments_get tool missing");
}
const tool: McpTool = found;

const input = {
  environmentName: ENV_NAME,
  expand: "status",
  resourceGroupName: RG,
  subscriptionId: SUB_ID,
};

async function dispatch(): Promise<void> {
  const result = await tool.handler(input);
  if (result.isError === true) {
    throw new Error(`dispatch failed: ${result.content[0]?.text ?? "unknown"}`);
  }
}

for (let i = 0; i < WARMUP; i += 1) {
  await dispatch();
}

const startedAt = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await dispatch();
}
const elapsedMs = performance.now() - startedAt;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
