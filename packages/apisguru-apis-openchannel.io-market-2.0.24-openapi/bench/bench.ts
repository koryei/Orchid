/**
 * Deterministic micro-benchmark for real SDK and MCP dispatch.
 *
 * Every iteration dispatches one SDK operation (through the endpoint table) and,
 * every fifth iteration, one semantic MCP tool call. The transport is an
 * in-process fetch stub, so the measured work is URL building, header handling,
 * JSON parsing and Zod validation. The last line is machine-readable JSON.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;

const fastFetch: FetchLike = async () =>
  new Response('{"ok":true,"list":[]}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

function pathParamsFor(template: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      params[name] = "bench1";
    }
  }
  return params;
}

const client = new OrchidClient({
  baseUrl: "https://bench.local/v2",
  fetch: fastFetch,
  timeoutMs: 5_000,
  maxRetries: 0,
});

const tools = createMcpTools(client);
const marketTool = tools.find((tool) => tool.name === "get_market");
if (marketTool === undefined) {
  throw new Error("get_market tool missing from the MCP catalogue");
}

const plan = SDK_ENDPOINTS.map((endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  params: pathParamsFor(endpoint.path),
}));

let dispatches = 0;
const started = performance.now();

for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
  const step = plan[iteration % plan.length];
  if (step !== undefined) {
    await client.call(step.method, step.path, step.params, { limit: 1 });
    dispatches += 1;
  }
  if (iteration % 5 === 0) {
    const result = await marketTool.handler({});
    if (result.isError === true) {
      throw new Error("MCP dispatch failed during the benchmark");
    }
    dispatches += 1;
  }
}

const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((dispatches * 1000) / Math.max(elapsedMs, 1));

console.log(JSON.stringify({ opsPerSec, iterations: dispatches }));
