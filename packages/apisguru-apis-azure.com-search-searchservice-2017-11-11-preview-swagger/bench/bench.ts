/**
 * Deterministic micro-benchmark for the SDK transport and the MCP dispatch
 * layer. Runs a fixed number of real dispatches against an in-process fetch
 * double and prints the measured throughput as the last line of output.
 */
import { SearchServiceClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const INDEX_BODY = JSON.stringify({
  name: "hotels",
  fields: [{ name: "hotelId", type: "Edm.String", key: true }],
});

const fetchDouble: FetchLike = async () =>
  new Response(INDEX_BODY, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new SearchServiceClient({
  baseUrl: "https://bench.local",
  apiKey: "bench-key",
  fetch: fetchDouble,
  maxRetries: 0,
});
const mcp = createMcpServer(client);

async function run(): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.getIndex("hotels");
    const result = await mcp.callTool("indexes_get", { indexName: "hotels" });
    if (result.isError === true) {
      throw new Error("benchmark dispatch failed");
    }
  }
  const elapsedMs = performance.now() - started;
  return ITERATIONS / (elapsedMs / 1000);
}

const opsPerSec = await run();
console.log(JSON.stringify({ opsPerSec: Math.round(opsPerSec), iterations: ITERATIONS }));
