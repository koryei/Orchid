/**
 * Deterministic micro-benchmark for the OpenAQ SDK and MCP dispatch paths.
 * Runs at least 10000 real dispatches against an in-process fetch and prints
 * the metrics as JSON on the last line.
 */
import { OpenAQClient, ROUTE_TABLE, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 500;
const PAYLOAD = JSON.stringify({ meta: { found: 1, limit: 100 }, results: [{ id: 1 }] });

const fetch: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OpenAQClient({ fetch, maxRetries: 0 });
const server = createMcpServer(client);
const route = ROUTE_TABLE.find((entry) => entry.path === "/v2/summary");
if (!route) {
  throw new Error("summary route missing from ROUTE_TABLE");
}
const toolName = "get_summary";
const tool = server.listTools().find((entry) => entry.name === toolName);
if (!tool) {
  throw new Error(`${toolName} tool missing from MCP server`);
}
const summaryRoute = route;
const summaryTool = tool;

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.call(summaryRoute, { query: { limit: 10, country: ["US"] } });
  } else {
    summaryTool.inputSchema.parse({ limit: 10 });
    await server.callTool(toolName, { limit: 10 });
  }
}

async function run(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await dispatch(index);
  }
}

await run(WARMUP);
const started = performance.now();
await run(ITERATIONS);
const elapsedMs = Math.max(performance.now() - started, 0.001);
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(`dispatched ${ITERATIONS} SDK/MCP operations in ${elapsedMs.toFixed(1)} ms`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
