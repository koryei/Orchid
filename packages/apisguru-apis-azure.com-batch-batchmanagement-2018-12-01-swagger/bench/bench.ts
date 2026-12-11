/**
 * Deterministic micro-benchmark for the Azure Batch Management SDK and MCP
 * server: dispatches real SDK methods and MCP tool handlers against an
 * in-memory mock transport and prints `{"opsPerSec": N, "iterations": M}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 1_000;

const fetchImpl: FetchLike = async (input) => {
  const url = input instanceof Request ? input.url : String(input);
  const body = url.includes("/listKeys")
    ? { accountName: "acct", primary: "abc", secondary: "def" }
    : url.includes("/pools/pool1")
      ? { name: "pool1", properties: { vmSize: "standard_d2s_v3" } }
      : url.includes("/batchAccounts")
        ? { value: [{ name: "acct", location: "japaneast" }] }
        : { value: [{ name: "Operations_List" }] };
  return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
};

const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", token: "bench-token" });
const server = createMcpServer(client);
const tools = createMcpTools(client);
const poolTool = tools.find((tool) => tool.operationId === "Pool_Get");
const keysTool = tools.find((tool) => tool.operationId === "BatchAccount_GetKeys");
if (poolTool === undefined || keysTool === undefined) {
  throw new Error("benchmark requires the Pool_Get and BatchAccount_GetKeys MCP tools");
}

const WORKLOADS: readonly (() => Promise<unknown>)[] = [
  () => client.operationsList(),
  () => client.batchAccountList(),
  () => client.poolGet({ resourceGroupName: "rg", accountName: "acct", poolName: "pool1" }),
  () => client.batchAccountGetKeys({ resourceGroupName: "rg", accountName: "acct" }),
  () => server.callTool("pool_get", { resourceGroupName: "rg", accountName: "acct", poolName: "pool1" }),
  () => poolTool.handler({ resourceGroupName: "rg", accountName: "acct", poolName: "pool1" }),
  () => keysTool.handler({ resourceGroupName: "rg", accountName: "acct" }),
  () => Promise.resolve(client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts", {}, {})),
];

async function run(iterations: number): Promise<void> {
  for (let index = 0; index < iterations; index += 1) {
    const workload = WORKLOADS[index % WORKLOADS.length];
    if (workload === undefined) {
      throw new Error("empty workload table");
    }
    await workload();
  }
}

await run(WARMUP);
const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1_000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
