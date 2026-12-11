/**
 * Deterministic micro-benchmark for the SDK request pipeline and the MCP dispatch layer.
 *
 * Run with `bun bench/bench.ts`. The last stdout line is always
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient, type FetchLike, type Server } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const RESOURCE_GROUP = "BenchGroup";
const SERVER_NAME = "benchserver";
const SERVER_PARAMS = { resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME } as const;

const SERVER: Server = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DBforPostgreSQL/servers/${SERVER_NAME}`,
  location: "westus",
  name: SERVER_NAME,
  properties: { sslEnforcement: "Enabled", storageProfile: { storageMB: 5120 }, version: "9.5" },
  sku: { capacity: 1, family: "Gen4", name: "B_Gen4_1", tier: "Basic" },
  type: "Microsoft.DBforPostgreSQL/servers",
};

const BODY = JSON.stringify(SERVER);
const ITERATIONS = 10_000;

const fastFetch: FetchLike = async () =>
  new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });

async function runSdk(client: OrchidClient, iterations: number): Promise<void> {
  for (let index = 0; index < iterations; index += 1) {
    const server = await client.getServer(SERVER_PARAMS);
    if (server.name !== SERVER_NAME) {
      throw new Error("benchmark sanity check failed");
    }
  }
}

async function runMcp(toolHandler: (input: unknown) => Promise<unknown>, iterations: number): Promise<void> {
  const input = {
    subscriptionId: SUB_ID,
    resourceGroupName: RESOURCE_GROUP,
    serverName: SERVER_NAME,
  };
  for (let index = 0; index < iterations; index += 1) {
    const result = await toolHandler(input);
    if (result === undefined) {
      throw new Error("benchmark sanity check failed");
    }
  }
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fastFetch, subscriptionId: SUB_ID, accessToken: "bench-token" });
  const server = createMcpServer(client);
  const tool = server.tools.find((entry) => entry.name === "servers_get");
  if (!tool) {
    throw new Error("servers_get tool missing");
  }

  // Warm up both code paths so the first JIT pass is not measured.
  await runSdk(client, 100);
  await runMcp(tool.handler, 100);

  const totalIterations = ITERATIONS * 2;
  const started = performance.now();
  await runSdk(client, ITERATIONS);
  await runMcp(tool.handler, ITERATIONS);
  const elapsedMs = performance.now() - started;

  const opsPerSec = Math.round((totalIterations / Math.max(elapsedMs, 0.001)) * 1000);
  console.log(
    JSON.stringify({
      sdkIterations: ITERATIONS,
      mcpIterations: ITERATIONS,
      elapsedMs: Number(elapsedMs.toFixed(2)),
      opsPerSec,
      iterations: totalIterations,
    })
  );
}

await main();
