/**
 * Deterministic dispatch benchmark for the SDK client and the MCP server.
 *
 * Runs real dispatches (SDK calls plus MCP tool handlers) against an
 * in-process fetch stub and prints one JSON line, so the ops/sec figure can be
 * compared across commits on the same host.
 */
import { ManagementServiceClient } from "../src/client";
import { findTool } from "../src/mcp";

/** Dispatch iterations; the benchmark contract requires at least 10000. */
const ITERATIONS = 10_000;

const TOOL_NAME = "get-companies-companyId";
const RESPONSE_BODY = JSON.stringify({ id: "BENCH", itemsTotal: 1 });

function stubFetch(): typeof globalThis.fetch {
  const impl = async (): Promise<Response> =>
    new Response(RESPONSE_BODY, {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  return impl as unknown as typeof globalThis.fetch;
}

async function main(): Promise<void> {
  const client = new ManagementServiceClient({ fetch: stubFetch(), maxRetries: 0 });
  const tool = findTool(TOOL_NAME);
  if (tool === undefined) {
    throw new Error(`Benchmark tool is missing: ${TOOL_NAME}`);
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.call("GET", "/companies", { query: { pageNumber: i % 10, pageSize: 20 } });
    if (i % 2 === 0) {
      await tool.handler({ companyId: `COM${i}` }, client);
    }
  }
  const elapsedMs = Math.max(performance.now() - started, 0.001);
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
