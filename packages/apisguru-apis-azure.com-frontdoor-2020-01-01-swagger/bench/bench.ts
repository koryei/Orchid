/**
 * Deterministic micro-benchmark of real SDK and MCP dispatch through the
 * generic request path. Prints the metrics as the last line of stdout.
 */
import { FrontDoorClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const FD = "frontDoor1";

const fetchImpl: FetchLike = async () =>
  new Response(JSON.stringify({ value: [{ name: FD }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const ITERATIONS = 12_000;

const client = new FrontDoorClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
const server = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  if (index % 3 === 0) {
    await client.call("FrontDoors_List", { params: { subscriptionId: SUB } });
  } else if (index % 3 === 1) {
    await client.call("FrontDoors_Get", { params: { resourceGroupName: RG, frontDoorName: FD } });
  } else {
    await server.callTool("front_doors_list_by_resource_group", { resourceGroupName: RG });
  }
}

async function main(): Promise<void> {
  for (let warmup = 0; warmup < 500; warmup += 1) {
    await dispatch(warmup);
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(i);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
