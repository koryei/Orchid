import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const SCOPE = `subscriptions/${SUB_ID}`;
const DEFAULT_ITERATIONS = 12_000;

const payloads: Record<string, unknown> = {
  "/providers/Microsoft.Consumption/operations": { value: [{ name: "Microsoft.Consumption/operations/read" }] },
  [`/${SCOPE}/providers/Microsoft.Consumption/tags`]: { properties: { tags: [{ key: "Department" }] } },
  [`/${SCOPE}/providers/Microsoft.Consumption/budgets`]: { value: [{ name: "TestBudget" }] },
};

const fetchImpl: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const body = payloads[url.pathname] ?? { value: [] };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

/** Deterministic SDK/MCP dispatch benchmark over an in-memory mock transport. */
export async function runBench(iterations: number = DEFAULT_ITERATIONS): Promise<{
  opsPerSec: number;
  iterations: number;
}> {
  const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, accessToken: "bench-token" });
  const server = createMcpServer(client);
  const started = performance.now();
  let completed = 0;
  for (let index = 0; index < iterations; index += 1) {
    switch (index % 4) {
      case 0:
        await client.operationsList();
        break;
      case 1:
        await client.tagsGet({ scope: SCOPE });
        break;
      case 2:
        await client.budgetsList({ scope: SCOPE });
        break;
      default:
        await server.callTool("tags_get", { scope: SCOPE });
        break;
    }
    completed += 1;
  }
  const elapsedMs = Math.max(performance.now() - started, 0.001);
  return { opsPerSec: Math.round((completed / elapsedMs) * 1000), iterations: completed };
}

if (import.meta.main) {
  const result = await runBench();
  console.log(JSON.stringify(result));
}
