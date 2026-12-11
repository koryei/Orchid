/**
 * Deterministic dispatch micro-benchmark.
 *
 * Measures real SDK transport dispatches and real MCP tool dispatches against
 * an in-memory fetch, then prints a single JSON metrics line.
 */

import { AppConfigurationClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 500;

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "myResourceGroup";
const STORE = "contoso";

/** In-memory fetch: no sockets, no timers, deterministic JSON payloads. */
const memoryFetch: FetchLike = async () =>
  new Response(JSON.stringify({ value: [{ name: "Primary", location: "westus", sku: { name: "Free" } }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new AppConfigurationClient({ fetch: memoryFetch, token: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

async function sdkDispatch(index: number): Promise<void> {
  if (index % 4 === 0) {
    await client.listOperations();
  } else if (index % 4 === 1) {
    await client.getConfigurationStore(SUBSCRIPTION, RESOURCE_GROUP, STORE);
  } else if (index % 4 === 2) {
    await client.listKeys(SUBSCRIPTION, RESOURCE_GROUP, STORE, { skipToken: "page" });
  } else {
    await client.listPrivateLinkResources(SUBSCRIPTION, RESOURCE_GROUP, STORE);
  }
}

async function mcpDispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    await server.callTool("operations_list", {});
  } else {
    await server.callTool("configuration_stores_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      configStoreName: STORE,
    });
  }
}

async function run(): Promise<number> {
  for (let i = 0; i < WARMUP; i += 1) {
    await sdkDispatch(i);
    await mcpDispatch(i);
  }

  let iterations = 0;
  const start = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await sdkDispatch(i);
    iterations += 1;
    await mcpDispatch(i);
    iterations += 1;
  }
  const elapsedMs = performance.now() - start;
  return Math.round((iterations / elapsedMs) * 1000);
}

const opsPerSec = await run();
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS * 2 }));
