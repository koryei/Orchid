/**
 * Deterministic micro-benchmark for SDK and MCP dispatch.
 *
 * Runs at least 10000 real dispatches (URL building, request/response
 * handling through a stub fetch, and MCP tool schema validation + handler)
 * and prints the result as JSON on the last line.
 */
import { ComputeClient, SDK_ENDPOINTS, type FetchLike, type OperationInput } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;

const responseBody = JSON.stringify({ value: [{ id: "op", name: "Microsoft.Compute/virtualMachines/read" }] });

const stubFetch: FetchLike = async () =>
  new Response(responseBody, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new ComputeClient({ fetch: stubFetch, maxRetries: 0 });
const tools = createMcpTools(client);

function inputFor(path: string): OperationInput {
  const params: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) params[name] = "sample-value";
  }
  return { path: params, query: { "api-version": "2018-04-01" } };
}

async function run(): Promise<number> {
  let completed = 0;
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const endpoint = SDK_ENDPOINTS[i % SDK_ENDPOINTS.length];
    if (!endpoint) continue;
    const input = inputFor(endpoint.path);
    if (i % 2 === 0) {
      await client.call(endpoint.operationId, input);
    } else {
      const tool = tools[i % tools.length];
      if (!tool) continue;
      const result = await tool.handler(input);
      if (result.isError) throw new Error(`tool dispatch failed for ${tool.name}`);
    }
    completed += 1;
  }
  const elapsedMs = performance.now() - started;
  console.log(JSON.stringify({ opsPerSec: Math.round((completed / elapsedMs) * 1000), iterations: completed }));
  return completed;
}

const iterations = await run();
if (iterations < ITERATIONS) {
  throw new Error(`expected ${ITERATIONS} dispatches, completed ${iterations}`);
}
