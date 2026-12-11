import { ConsumptionClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools, type McpTool } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const SCOPE = `/subscriptions/${SUBSCRIPTION}`;
const BUDGET = "BenchBudget";

const payload = new TextEncoder().encode(
  JSON.stringify({
    value: [{ name: "Microsoft.Consumption/usageDetails/read" }],
    properties: { tags: [{ key: "Department" }] },
  })
);

const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new ConsumptionClient({ fetch: fetchImpl, token: "bench-token" });
const tools = createMcpTools(client);
const server = createMcpServer(client);

function pick(name: string): McpTool {
  const tool = tools.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`Benchmark tool missing from the MCP catalogue: ${name}`);
  }
  return tool;
}

const operationsTool = pick("operations_list");
const tagsTool = pick("tags_get");
const budgetsTool = pick("budgets_list");

const iterations = 10_000;

async function main(): Promise<void> {
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await client.listOperations();
    await client.getTags(SCOPE);
    await client.getBudget(SCOPE, BUDGET);
    await operationsTool.handler({});
    await tagsTool.handler({ scope: SCOPE });
    await budgetsTool.handler({ scope: SCOPE });
    await server.callTool("operations_list", {});
    tagsTool.inputSchema.safeParse({ scope: SCOPE });
  }
  const elapsed = performance.now() - started;
  const dispatches = iterations * 8;
  const opsPerSec = Math.round((dispatches / elapsed) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: dispatches }));
}

await main();
