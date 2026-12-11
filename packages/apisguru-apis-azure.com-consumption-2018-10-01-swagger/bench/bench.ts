/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Measures in-memory dispatch only (no sockets): URL building, path templating,
 * query encoding, header preparation, JSON decoding, Zod schema validation and
 * MCP tool dispatch. Prints one JSON line as its LAST line so the milestone gate
 * can parse `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import type { FetchLike } from "../src/client";

const ITERATIONS = 12_000;

const PAYLOAD = JSON.stringify({
  value: [
    { id: "/subscriptions/sub-1", name: "budget-1", type: "Microsoft.Consumption/budgets" },
    { id: "/subscriptions/sub-1", name: "budget-2", type: "Microsoft.Consumption/budgets" },
  ],
  nextLink: "https://management.azure.com/subscriptions/sub-1?$skiptoken=abc",
});

const fetchImpl: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token" });
const server = createMcpServer(client);
const tools = createMcpTools(client);
const budgetsGet = tools.find((tool) => tool.name === "budgets_get");

if (budgetsGet === undefined) {
  throw new Error("budgets_get tool missing from the catalogue");
}

const input = { subscriptionId: "sub-1", budgetName: "budget-1" };

async function dispatch(index: number): Promise<void> {
  const mode = index % 4;
  if (mode === 0) {
    await client.budgetsGet("sub-1", "budget-1");
  } else if (mode === 1) {
    await client.usageDetailsList("sub-1", { $top: 10, $filter: "tags eq 'dev'" });
  } else if (mode === 2) {
    budgetsGet.inputSchema.safeParse(input);
    await budgetsGet.handler(input);
  } else {
    await server.callTool("marketplaces_list", { subscriptionId: "sub-1", $top: 5 });
  }
}

async function main(): Promise<void> {
  // Warm up so the first-iteration JIT cost is not counted.
  for (let i = 0; i < 200; i += 1) {
    await dispatch(i);
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(i);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
