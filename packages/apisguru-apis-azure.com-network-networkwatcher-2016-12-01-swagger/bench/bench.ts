import { NetworkWatcherClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 200;
const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-network";
const PAYLOAD = JSON.stringify({ value: [{ name: "watcher-eastus", location: "eastus" }] });

/** Deterministic in-process transport: no sockets, no timers, no randomness. */
const fetchStub: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new NetworkWatcherClient({ fetch: fetchStub, token: "bench-token", baseDelayMs: 0 });
const server = createMcpServer(client);

/** One real dispatch: alternating SDK call and MCP tool invocation. */
async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.listNetworkWatchers(SUBSCRIPTION, RESOURCE_GROUP);
    return;
  }
  const result = await server.callTool("network_watchers_list", {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
  });
  if (result.isError === true) {
    throw new Error("MCP dispatch failed during benchmark");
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
  const elapsedMs = Math.max(performance.now() - started, 1);
  const opsPerSec = Math.round(ITERATIONS / (elapsedMs / 1000));
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
