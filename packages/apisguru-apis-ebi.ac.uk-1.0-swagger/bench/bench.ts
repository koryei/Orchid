/**
 * Deterministic micro-benchmark for the CROssBAR SDK and MCP dispatch.
 *
 * Runs at least 10,000 real dispatches through the SDK client and the
 * semantic MCP server (against an in-process fetch stub, so no network is
 * involved) and prints a JSON summary as its last line.
 */
import { CrossbarClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const stubFetch: FetchLike = async () =>
  new Response('{"targets":[{"accession":"P12345"}],"pageMeta":{"currentPage":0}}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

async function run(): Promise<void> {
  const client = new CrossbarClient({ fetch: stubFetch, maxRetries: 0 });
  const server = createMcpServer(client);
  const iterations = ITERATIONS;

  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    if (index % 2 === 0) {
      await client.getTargets({ accession: ["P12345"], limit: 10 });
    } else {
      const result = await server.callTool("get_chembl_targets", { accession: ["P12345"], limit: 10 });
      if (result.isError === true) throw new Error("MCP dispatch failed during the benchmark");
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations * 1000) / Math.max(elapsedMs, 0.001));

  console.log(`dispatches: ${iterations} in ${elapsedMs.toFixed(1)} ms`);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
