/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Each loop performs one real SDK request (through the full retry, header and
 * URL-building pipeline) and one real MCP tool dispatch (Zod validation plus
 * handler execution) against an in-memory fetch double, so `ITERATIONS` loops
 * yield twice as many dispatches. The last line of stdout is machine-readable:
 * {"opsPerSec": N, "iterations": M}.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const PAYLOAD = JSON.stringify({ value: [{ name: "Microsoft.DataFactory/factories/read" }] });

function fastFetch(): FetchLike {
  const headers = new Headers({ "Content-Type": "application/json" });
  return async () =>
    ({
      ok: true,
      status: 200,
      statusText: "OK",
      headers,
      text: async () => PAYLOAD,
    }) as Response;
}

async function run(): Promise<number> {
  const client = new OrchidClient({ fetch: fastFetch(), maxRetries: 0 });
  const server = createMcpServer(client);
  const scope = { subscriptionId: "sub", resourceGroupName: "rg", factoryName: "f1" };
  let dispatches = 0;
  for (let i = 0; i < ITERATIONS; i += 1) {
    const factory = await client.factoriesGet(scope);
    if (factory === undefined) {
      throw new Error("SDK dispatch returned no value");
    }
    const toolResult = await server.callTool("factories_get", scope);
    if (toolResult.isError === true) {
      throw new Error(`MCP dispatch failed: ${toolResult.content[0]?.text ?? "unknown"}`);
    }
    dispatches += 2;
  }
  return dispatches;
}

const started = performance.now();
const dispatches = await run();
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((dispatches / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: dispatches }));
