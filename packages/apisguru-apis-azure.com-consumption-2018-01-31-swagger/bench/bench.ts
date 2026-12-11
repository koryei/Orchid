/**
 * Deterministic micro-benchmark for the Consumption SDK and MCP server.
 *
 * Every iteration performs one real dispatch: half go through the typed SDK
 * client, half through a semantic MCP tool (Zod validation + handler). The
 * mock transport answers from memory so the number measures our own code.
 *
 * Last line of stdout: {"opsPerSec": number, "iterations": number}
 */

import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const PAYLOAD = { value: [{ name: "Microsoft.Consumption/usageDetails/read" }] };

const inMemoryFetch: FetchLike = async () =>
  new Response(JSON.stringify(PAYLOAD), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

async function run(): Promise<number> {
  const client = new OrchidClient({ fetch: inMemoryFetch });
  const mcp = createMcpServer(client);
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    if (index % 2 === 0) {
      await client.operationsList();
    } else {
      const result = await mcp.callTool("operations_list", {});
      if (result.isError === true) {
        throw new Error("MCP dispatch failed during benchmark");
      }
    }
  }
  return performance.now() - started;
}

const elapsedMs = await run();
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

console.log(
  `dispatched ${ITERATIONS} SDK/MCP operations in ${elapsedMs.toFixed(1)}ms ` +
    `(${opsPerSec} ops/sec)`
);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
