/**
 * Deterministic micro-benchmark for real SDK + MCP dispatch paths.
 * Prints a single JSON line: {"opsPerSec": number, "iterations": number}
 */
import { createClient, type ClientOptions } from "../src/client.js";
import { createTools, type McpTool } from "../src/mcp.js";

const ITERATIONS = 10_000;
const PAYLOAD = JSON.stringify({ value: [{ id: "/subscriptions/sub-1/resourceGroups/rg-1", name: "rg-1" }] });

async function mockFetch(_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> {
  return new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });
}

function options(): ClientOptions {
  return { fetch: mockFetch as typeof globalThis.fetch, baseUrl: "https://management.azure.com", maxRetries: 0 };
}

function requireTool(tools: McpTool[], name: string): McpTool {
  const found = tools.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`missing MCP tool: ${name}`);
  }
  return found;
}

export async function runBenchmark(iterations: number = ITERATIONS): Promise<{ opsPerSec: number; iterations: number }> {
  const client = createClient(options());
  const tools = createTools(options());
  const listTool = requireTool(tools, "resource_groups_list");
  const getTool = requireTool(tools, "resource_groups_get");
  const start = performance.now();

  for (let i = 0; i < iterations; i++) {
    await client.listResourceGroups({ subscriptionId: "sub-1", top: 5 });
    await listTool.handler({ subscriptionId: "sub-1" });
    await getTool.handler({ subscriptionId: "sub-1", resourceGroupName: `rg-${i % 32}` });
  }

  const elapsedMs = performance.now() - start;
  const opsPerSec = Math.round((iterations * 1000) / Math.max(elapsedMs, 0.001));
  return { opsPerSec, iterations };
}

if (import.meta.main) {
  const result = await runBenchmark();
  console.log(JSON.stringify(result));
}
