import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

/**
 * Deterministic micro-benchmark: every iteration performs one real SDK
 * dispatch (URL build + guards + fetch + JSON parse) and one real MCP
 * dispatch (Zod validation + handler), so the number reflects real work.
 */

const ITERATIONS = 12_000;

const payload = JSON.stringify({
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Web/serverfarms/plan",
  location: "East US",
  name: "plan",
  properties: { name: "plan", provisioningState: "Succeeded" },
});

const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const params = { subscriptionId: "sub", resourceGroupName: "rg", name: "plan" } as const;

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token", maxRetries: 0 });
  const tools = createMcpTools(client);
  const getTool = tools.find((tool) => tool.name === "app_service_plans_get");
  if (getTool === undefined) {
    throw new Error("bench requires the app_service_plans_get tool");
  }

  for (let warmup = 0; warmup < 200; warmup += 1) {
    await client.get(params);
    await getTool.handler(params);
  }

  const started = performance.now();
  let completed = 0;
  for (let index = 0; index < ITERATIONS; index += 1) {
    const plan = await client.get(params);
    if (plan.name !== "plan") {
      throw new Error("unexpected SDK payload");
    }
    const toolResult = await getTool.handler(params);
    if (toolResult.isError !== undefined) {
      throw new Error("unexpected MCP error result");
    }
    completed += 2;
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((completed / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
