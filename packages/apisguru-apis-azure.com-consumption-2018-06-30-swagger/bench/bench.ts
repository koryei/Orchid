/**
 * Deterministic micro-benchmark for the Consumption SDK and MCP dispatch.
 *
 * Every iteration performs real work: URL construction for a spec endpoint,
 * SDK request dispatch through an in-memory stateful transport (including
 * 429 retry handling), MCP tool lookup, strict Zod validation and handler
 * execution. The last stdout line is the required JSON metrics object.
 */
import { ConsumptionClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const BUDGET_NAME = "BenchBudget";

let served = 0;

const benchFetch: FetchLike = async () => {
  served += 1;
  if (served % 7 === 0) {
    return new Response(JSON.stringify({ message: "slow down" }), {
      status: 429,
      headers: { "Content-Type": "application/json", "Retry-After": "0" },
    });
  }
  return new Response(JSON.stringify({ value: [{ name: BUDGET_NAME, properties: { amount: 1 } }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new ConsumptionClient({
  fetch: benchFetch,
  maxRetries: 1,
  baseDelayMs: 0,
  sleep: async () => {},
  token: "bench-token",
});

const server = createMcpServer(client);

async function runIteration(): Promise<void> {
  const url = client.buildUrl(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Consumption/budgets`, {
    "$top": 5,
    "api-version": client.apiVersion,
  });
  if (!url.searchParams.has("api-version")) {
    throw new Error("api-version missing");
  }
  const budgets = await client.listBudgets(SUBSCRIPTION);
  if (!budgets.value || budgets.value.length === 0) {
    throw new Error("unexpected empty budgets payload");
  }
  const toolResult = await server.callTool("budgets_get", { subscriptionId: SUBSCRIPTION, budgetName: BUDGET_NAME });
  if (toolResult.isError) {
    throw new Error("MCP dispatch failed");
  }
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await runIteration();
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
