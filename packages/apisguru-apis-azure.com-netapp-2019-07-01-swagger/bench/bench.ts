/**
 * Deterministic micro-benchmark for the NetApp SDK and MCP dispatch layers.
 *
 * Every iteration performs real work: parameterised URL construction, an SDK
 * call through an in-memory fetch, and a full MCP tool dispatch through its Zod
 * schema. The last line is machine-readable:
 *
 *   {"opsPerSec": 123456, "iterations": 10000}
 */

import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;

const SUB = "sub-1";
const RG = "rg-1";
const ACCOUNT = "account-1";
const POOL = "pool-1";
const VOLUME = "volume-1";

const ACCOUNT_BODY = JSON.stringify({
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.NetApp/netAppAccounts/account-1",
  location: "eastus",
  name: ACCOUNT,
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.NetApp/netAppAccounts",
});

const inMemoryFetch: FetchLike = async () =>
  new Response(ACCOUNT_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({
  baseUrl: "https://management.azure.com",
  accessToken: "bench-token",
  fetch: inMemoryFetch,
  maxRetries: 0,
});

const tools = createMcpTools(client);
const accountTool = tools.find((tool) => tool.name === "accounts_get");
const operationsTool = tools.find((tool) => tool.name === "operations_list");
if (!accountTool || !operationsTool) {
  throw new Error("benchmark requires the accounts_get and operations_list tools");
}

const accountParams = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT };

async function dispatch(iteration: number): Promise<void> {
  const poolName = `${POOL}-${iteration % 7}`;
  client.buildUrl(
    `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.NetApp/netAppAccounts/${ACCOUNT}/capacityPools/${poolName}/volumes/${VOLUME}`,
    { "api-version": "2019-07-01" }
  );
  await client.accountsGet(accountParams);
  await accountTool?.handler(accountParams);
  if (iteration % 10 === 0) {
    await operationsTool?.handler({});
  }
}

async function main(): Promise<void> {
  await dispatch(0);
  const started = performance.now();
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
    await dispatch(iteration);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
  if (MCP_TOOLS.length !== 24) {
    throw new Error(`expected 24 MCP tools, found ${MCP_TOOLS.length}`);
  }
}

await main();
