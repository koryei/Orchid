/**
 * Dispatch benchmark: real SDK and MCP handler calls against an in-process
 * fetch stub, so no network is involved and the number is comparable across runs.
 *
 * Usage: bun bench/bench.ts [iterations]
 * The last printed line is JSON: {"opsPerSec": N, "iterations": M}
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, type McpToolResult } from "../src/mcp";

const DEFAULT_ITERATIONS = 10_000;

const ITERATIONS = (() => {
  const raw = process.argv[2];
  const parsed = raw === undefined ? Number.NaN : Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_ITERATIONS;
})();

const PAYLOAD = JSON.stringify({
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sto8596",
  kind: "Storage",
  location: "eastus",
  name: "sto8596",
  sku: { name: "Standard_GRS", tier: "Standard" },
  tags: { wave: "bench" },
});

/** Counts dispatches so the benchmark can report real work performed. */
let dispatches = 0;

const fetchStub: FetchLike = async () => {
  dispatches += 1;
  return new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });
};

const client = new OrchidClient({ fetch: fetchStub, accessToken: "bench-token" });
const server = createMcpServer(client);
const tool = server.listTools().find((entry) => entry.name === "storage_accounts_get_properties");
if (!tool) {
  throw new Error("benchmark tool missing from the MCP catalogue");
}
const toolName = tool.name;

const ACCOUNT_INPUT = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  accountName: "sto8596",
};

const invalidInput = { subscriptionId: "", resourceGroupName: "rg", accountName: "sto8596" };

async function runIteration(index: number): Promise<void> {
  const call = index % 4;
  if (call === 0) {
    await client.storageAccountsGetProperties(ACCOUNT_INPUT);
    return;
  }
  if (call === 1) {
    const ok: McpToolResult = await server.callTool(toolName, ACCOUNT_INPUT);
    if (ok.isError === true) {
      throw new Error("valid MCP input was rejected");
    }
    return;
  }
  if (call === 2) {
    const rejected = await server.callTool(toolName, invalidInput);
    if (rejected.isError !== true) {
      throw new Error("invalid MCP input was accepted");
    }
    return;
  }
  await client.storageAccountsGetProperties({ ...ACCOUNT_INPUT, apiVersion: "2017-10-01" });
}

// Warm-up so the first measured iteration is not dominated by JIT compilation.
for (let index = 0; index < 500; index += 1) {
  await runIteration(index);
}

dispatches = 0;
const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await runIteration(index);
}
const elapsedMs = performance.now() - started;

if (dispatches === 0) {
  throw new Error("benchmark performed no dispatches");
}

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.log(`dispatches=${dispatches} iterations=${ITERATIONS} elapsedMs=${elapsedMs.toFixed(1)}`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
