/**
 * Deterministic micro-benchmark for the Azure Compute SDK + MCP dispatch.
 *
 * Runs at least 10000 real dispatch iterations against an in-memory fetch and
 * prints `{"opsPerSec": number, "iterations": number}` as its last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;
const OPS = "/providers/Microsoft.Compute/operations";
const VM_LIST = JSON.stringify({ value: [{ name: "vm1", location: "eastus" }] });

const inMemory: FetchLike = async () =>
  new Response(VM_LIST, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: inMemory, accessToken: "bench-token", maxRetries: 0 });
const listTool = createMcpTools(client).find((tool) => tool.operationId === "VirtualMachines_ListAll");

if (!listTool) {
  throw new Error("VirtualMachines_ListAll tool missing from the MCP catalogue");
}

const input = { subscriptionId: "sub" };

// Warm up the JIT before measuring.
for (let i = 0; i < 500; i += 1) {
  await client.requestOperation("GET", OPS);
  listTool.inputSchema.safeParse(input);
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await client.requestOperation("GET", OPS);
  const parsed = listTool.inputSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("benchmark input failed schema validation");
  }
  if (i % 4 === 0) {
    await listTool.handler(input);
  }
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.log(`# ${ITERATIONS} iterations in ${elapsedMs.toFixed(1)} ms`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
