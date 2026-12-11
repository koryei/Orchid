/**
 * Deterministic micro-benchmark for the SDK client and the semantic MCP server.
 *
 * Every iteration performs one real SDK dispatch (`tasksList` through the full
 * request pipeline) and one real MCP dispatch (`tasks_list` through the strict
 * Zod schema and handler). The last stdout line is the JSON metrics object
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "myResourceGroup";
const REGISTRY = "myRegistry";
const scope = { subscriptionId: SUB, resourceGroupName: RG, registryName: REGISTRY };
const mcpInput = { subscriptionId: SUB, resourceGroupName: RG, registryName: REGISTRY };
const BODY = JSON.stringify({ value: [{ name: "run1", properties: { runId: "run1", status: "Succeeded" } }] });
const LOOPS = 10_000;
const WARMUP = 500;
const DISPATCHES_PER_LOOP = 2;

const fetchImpl: FetchLike = async () =>
  new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 0 });
const server = createMcpServer(client);

async function dispatch(): Promise<void> {
  const listed = await client.tasksList(scope);
  if (listed.value?.[0]?.name !== "run1") {
    throw new Error("benchmark SDK dispatch returned an unexpected payload");
  }
  const result = await server.callTool("tasks_list", mcpInput);
  if (result.isError || !result.content[0]?.text.includes("run1")) {
    throw new Error("benchmark MCP dispatch returned an unexpected result");
  }
}

for (let i = 0; i < WARMUP; i += 1) {
  await dispatch();
}

const startedAt = performance.now();
for (let i = 0; i < LOOPS; i += 1) {
  await dispatch();
}
const elapsedMs = performance.now() - startedAt;
const iterations = LOOPS * DISPATCHES_PER_LOOP;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
