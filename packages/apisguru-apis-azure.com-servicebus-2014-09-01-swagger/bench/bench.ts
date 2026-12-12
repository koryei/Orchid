/**
 * Deterministic micro-benchmark for the Service Bus SDK and MCP dispatch layer.
 *
 * Runs >= 10000 real dispatches against an in-memory fetch implementation and
 * prints `{"opsPerSec": N, "iterations": M}` as the last line.
 */
import { ServiceBusClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const WARMUP = 500;

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", namespaceName: "ns-test-1" };

const PAYLOAD = JSON.stringify({
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ServiceBus/namespaces/ns-test-1",
  location: "westus",
  name: "ns-test-1",
  type: "Microsoft.ServiceBus/Namespaces",
  sku: { name: "Standard", tier: "Standard" },
  properties: { status: "Active" },
});

const fetchImpl: FetchLike = async () => new Response(PAYLOAD, {
  status: 200,
  headers: { "Content-Type": "application/json" },
});

const client = new ServiceBusClient({ fetch: fetchImpl, maxRetries: 0, baseDelayMs: 0 });
const server = createMcpServer(client);

async function dispatch(index: number): Promise<unknown> {
  if (index % 2 === 0) {
    return client.namespacesGet(SCOPE);
  }
  return server.callTool("queues_get", { ...SCOPE, queueName: "orders" });
}

async function run(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    const result = await dispatch(index);
    if (result === undefined || result === null) {
      throw new Error("dispatch returned no result");
    }
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;

const opsPerSec = elapsedMs > 0 ? Math.round((ITERATIONS / elapsedMs) * 1000) : ITERATIONS * 1000;

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
