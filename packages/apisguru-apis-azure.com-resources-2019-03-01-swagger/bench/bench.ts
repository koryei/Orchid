/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Every iteration performs a real SDK request (against an in-process fetch
 * stub, so no sockets are involved) and a real MCP tool dispatch, then prints
 * the measured throughput as JSON on the last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { clampSlice } from "../src/table";

const ITERATIONS = 12000;
const BATCH = 500;
const SUB = "00000000-0000-0000-0000-000000000000";

const payload = JSON.stringify({ value: [{ id: "res", location: "eastus" }] });

const fetchStub: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({
  fetch: fetchStub,
  subscriptionId: SUB,
  token: "bench-token",
  maxRetries: 0,
  timeoutMs: 5000,
});

const server = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  await client.resourceGroupsGet({ resourceGroupName: `rg-${index}` });
  const result = await server.callTool("resource_groups_get", { resourceGroupName: `rg-${index}` });
  if (result.isError === true) {
    throw new Error(`MCP dispatch failed in benchmark iteration ${index}`);
  }
}

async function run(): Promise<void> {
  // Warm-up keeps JIT noise out of the measured window.
  for (let index = 0; index < 200; index += 1) {
    await dispatch(-1);
  }

  let dispatched = 0;
  const started = performance.now();
  while (dispatched < ITERATIONS) {
    const { from, to } = clampSlice({ from: dispatched, to: dispatched + BATCH }, ITERATIONS);
    for (let index = from; index < to; index += 1) {
      await dispatch(index);
    }
    dispatched = to;
  }
  const elapsedMs = performance.now() - started;
  // Each iteration is one SDK request plus one MCP tool dispatch.
  const opsPerSec = Math.round((dispatched * 2 * 1000) / Math.max(elapsedMs, 0.001));
  console.log(JSON.stringify({ opsPerSec, iterations: dispatched }));
}

await run();
