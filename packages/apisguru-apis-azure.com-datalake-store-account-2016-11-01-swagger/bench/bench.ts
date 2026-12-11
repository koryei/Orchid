/**
 * Deterministic micro-benchmark over every SDK operation.
 *
 * The transport is an in-process stub (no sockets, no timers), so the numbers
 * reflect URL building, path filling, guard checks, body serialisation and
 * response parsing. The last printed line is machine readable:
 * `{"opsPerSec": N, "iterations": M}`.
 */

import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { DISPATCH_TABLE } from "./dispatch";

const ITERATIONS = 10_400;
const SUB = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const BODY = new TextEncoder().encode(JSON.stringify({ value: [{ name: "acct", location: "eastus2" }] }));

const stub: FetchLike = async () =>
  new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({
  baseUrl: "https://management.azure.com",
  subscriptionId: SUB,
  token: "bench-token",
  fetch: stub,
});

const server = createMcpServer(client);
const rows = DISPATCH_TABLE;
const tools = server.tools;
const HALF = Math.floor(ITERATIONS / 2);

const TOOL_INPUT = {
  resourceGroupName: "rg",
  accountName: "acct",
  firewallRuleName: "rule",
  trustedIdProviderName: "idp",
  virtualNetworkRuleName: "vnet",
  location: "EastUS2",
  body: { location: "eastus2" },
};

async function runSdk(iterations: number): Promise<number> {
  let completed = 0;
  for (let index = 0; index < iterations; index += 1) {
    const row = rows[index % rows.length];
    if (row === undefined) {
      continue;
    }
    await row.run(client);
    completed += 1;
  }
  return completed;
}

async function runMcp(iterations: number): Promise<number> {
  let completed = 0;
  for (let index = 0; index < iterations; index += 1) {
    const tool = tools[index % tools.length];
    if (tool === undefined) {
      continue;
    }
    const parsed = tool.inputSchema.safeParse(TOOL_INPUT);
    if (parsed.success) {
      await tool.handler(parsed.data);
      completed += 1;
    }
  }
  return completed;
}

async function main(): Promise<void> {
  // Warm up both dispatch paths before measuring.
  await runSdk(HALF);
  await runMcp(HALF);

  const started = performance.now();
  const sdkIterations = await runSdk(HALF);
  const mcpIterations = await runMcp(HALF);
  const elapsedMs = performance.now() - started;
  const iterations = sdkIterations + mcpIterations;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

  console.log(JSON.stringify({ sdkIterations, mcpIterations, elapsedMs: Math.round(elapsedMs) }));
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
