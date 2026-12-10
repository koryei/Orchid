/**
 * Deterministic micro-benchmark for the Cosmos DB SDK + MCP tool dispatch.
 *
 * Runs `ITERATIONS` real dispatches (SDK `invoke` + MCP tool handler) against an
 * in-memory fetch and prints a single JSON line: {"opsPerSec": number, "iterations": number}
 */
import { CosmosDbClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

/** Minimum iteration count required by the benchmark contract. */
const ITERATIONS = 20_000;

const PAYLOAD = JSON.stringify({ value: [{ name: "bench", type: "Microsoft.DocumentDB/databaseAccounts" }] });

/** In-memory fetch that answers instantly so the benchmark measures dispatch overhead. */
const fetchImpl: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new CosmosDbClient({ fetch: fetchImpl, maxRetries: 0 });
const tools: readonly McpTool[] = createMcpTools(client);

interface Plan {
  readonly operationId: string;
  readonly params: Record<string, string>;
  readonly tool: McpTool | undefined;
  readonly toolInput: Record<string, unknown>;
}

const plans: Plan[] = SDK_ENDPOINTS.map((endpoint) => {
  const params: Record<string, string> = {};
  for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    params[name] = `${name}-bench`;
  }
  const tool = tools.find((entry) => entry.operationId === endpoint.operationId);
  return { operationId: endpoint.operationId, params, tool, toolInput: { ...params } };
});

async function run(): Promise<number> {
  let completed = 0;
  for (let i = 0; i < ITERATIONS; i += 1) {
    const plan = plans[i % plans.length];
    if (!plan) {
      throw new Error("bench plan missing");
    }
    await client.invoke(plan.operationId, plan.params);
    if (plan.tool) {
      await plan.tool.handler(plan.toolInput);
    }
    completed += 1;
  }
  return completed;
}

const started = performance.now();
const iterations = await run();
const elapsedMs = Math.max(performance.now() - started, 0.001);
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
