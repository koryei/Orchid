/**
 * Deterministic micro-benchmark: dispatches real SDK and MCP calls against an
 * in-memory mock transport and prints `{"opsPerSec": N, "iterations": M}`.
 */
import { OrchidClient, type FetchLike, type JsonObject } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 500;

const NAMESPACE: JsonObject = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ServiceBus/namespaces/ns-one",
  name: "ns-one",
  location: "South Central US",
  properties: { provisioningState: "Succeeded" },
  sku: { name: "Standard", tier: "Standard" },
  type: "Microsoft.ServiceBus/Namespaces",
};

const PAYLOAD = JSON.stringify(NAMESPACE);
const HEADERS = { "Content-Type": "application/json" };

const fetchImpl: FetchLike = async () => new Response(PAYLOAD, { status: 200, headers: HEADERS });

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token" });
const params = { subscriptionId: "sub-1", resourceGroupName: "rg-1", namespaceName: "ns-one" };
const tools = createMcpTools(client);
const tool = tools.find((entry) => entry.name === "namespaces_get");
if (!tool) {
  throw new Error("namespaces_get tool missing");
}

async function workload(): Promise<void> {
  await client.namespacesGet(params);
  const result = await tool.handler(params);
  if (result.isError) {
    throw new Error("MCP dispatch failed during benchmark");
  }
}

async function run(iterations: number): Promise<void> {
  for (let i = 0; i < iterations; i += 1) {
    await workload();
  }
}

await run(WARMUP);
const start = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - start;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
