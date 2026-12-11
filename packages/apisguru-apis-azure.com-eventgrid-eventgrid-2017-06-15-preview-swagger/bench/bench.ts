/**
 * Deterministic micro-benchmark of real SDK and MCP dispatch.
 *
 * Every iteration resolves an endpoint row, fills its path, performs a mocked
 * HTTP round trip, and (every other iteration) dispatches the matching MCP
 * tool through its Zod schema and handler. The last stdout line is the JSON
 * metrics object consumed by the acceptance gate.
 */

import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const PAYLOAD = JSON.stringify({ value: [{ name: "Microsoft.EventGrid/topics/write" }] });

const fetchImpl: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
const server = createMcpServer(client);

const SDK_KEY = "GET /providers/Microsoft.EventGrid/operations";
const MCP_TOOL = "operations_list";

async function run(): Promise<void> {
  let dispatched = 0;
  for (let index = 0; index < ITERATIONS; index += 1) {
    const result = await client.request<{ value: unknown[] }>(SDK_KEY);
    if (result.value.length !== 1) {
      throw new Error("SDK dispatch returned an unexpected payload");
    }
    dispatched += 1;
    if (index % 2 === 0) {
      const tool = await server.callTool(MCP_TOOL, {});
      if (tool.isError === true) {
        throw new Error(`MCP dispatch failed: ${tool.content[0]?.text ?? ""}`);
      }
      dispatched += 1;
    }
  }
  if (dispatched < 10_000) {
    throw new Error(`benchmark dispatched only ${dispatched} operations`);
  }
}

await run();
const started = performance.now();
await run();
const elapsedMs = Math.max(performance.now() - started, 0.001);
const operations = ITERATIONS + Math.ceil(ITERATIONS / 2);
const opsPerSec = Math.round((operations / elapsedMs) * 1000);

console.log(`dispatched ${operations} SDK/MCP operations in ${elapsedMs.toFixed(2)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: operations }));
