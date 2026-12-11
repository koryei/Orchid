/**
 * Deterministic micro-benchmark for the Azure Network Watcher SDK and MCP
 * dispatch paths. Prints `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient, createMcpServer, type FetchLike } from "../src/index";

const ITERATIONS = 20_000;
const WARMUP = 2_000;

const PAYLOAD = JSON.stringify({ value: [{ name: "nw1", location: "eastus" }] });

const fetchImpl: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token" });
const server = createMcpServer(client);

const watcherParams = { subscriptionId: "sub", resourceGroupName: "rg1", networkWatcherName: "nw1" };

async function sdkDispatch(): Promise<void> {
  await client.networkWatchersGet(watcherParams);
}

async function mcpDispatch(): Promise<void> {
  const result = await server.callTool("network_watchers_get", watcherParams);
  if (result.isError === true) {
    throw new Error("MCP dispatch failed during benchmark");
  }
}

async function run(fn: () => Promise<void>, iterations: number): Promise<number> {
  for (let i = 0; i < WARMUP; i += 1) {
    await fn();
  }
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await fn();
  }
  const elapsedMs = performance.now() - started;
  return elapsedMs > 0 ? (iterations / elapsedMs) * 1000 : iterations;
}

const sdkOps = await run(sdkDispatch, ITERATIONS);
const mcpOps = await run(mcpDispatch, ITERATIONS);
const opsPerSec = Math.round((sdkOps + mcpOps) / 2);

console.log(
  JSON.stringify({
    opsPerSec,
    iterations: ITERATIONS * 2,
    sdkOpsPerSec: Math.round(sdkOps),
    mcpOpsPerSec: Math.round(mcpOps),
  })
);
