/**
 * Deterministic micro-benchmark for the Azure Batch Management SDK and its
 * semantic MCP server.
 *
 * Every iteration performs a real dispatch: URL expansion, query-string
 * assembly, header construction, JSON serialization, transport call, response
 * parsing and (for the MCP half) strict Zod validation of the tool input.
 *
 * Prints one JSON line: {"opsPerSec": number, "iterations": number}
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const WARMUP = 1_000;

const POOL_BODY = JSON.stringify({
  etag: 'W/"0x8D4EDFEBFADF4AB"',
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Batch/batchAccounts/sampleacct/pools/testpool",
  name: "testpool",
  properties: { allocationState: "Steady", provisioningState: "Succeeded", vmSize: "STANDARD_D4" },
  type: "Microsoft.Batch/batchAccounts/pools",
});

/** In-memory transport that answers every call with a canned pool payload. */
const fetchImpl: FetchLike = async () =>
  new Response(POOL_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token" });
const server = createMcpServer(client);

const POOL_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  accountName: "sampleacct",
  poolName: "testpool",
};

async function dispatch(iteration: number): Promise<void> {
  if (iteration % 2 === 0) {
    const pool = await client.poolGet(POOL_PARAMS);
    if (pool.name !== "testpool") {
      throw new Error("SDK dispatch returned an unexpected payload");
    }
    return;
  }
  const result = await server.callTool("pool_get", POOL_PARAMS);
  if (result.isError === true) {
    throw new Error(`MCP dispatch failed: ${result.content[0]?.text ?? "unknown"}`);
  }
}

async function main(): Promise<void> {
  for (let index = 0; index < WARMUP; index += 1) {
    await dispatch(index);
  }

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
