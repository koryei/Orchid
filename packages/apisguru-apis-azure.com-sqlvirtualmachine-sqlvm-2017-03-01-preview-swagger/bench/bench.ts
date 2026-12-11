/**
 * Deterministic micro-benchmark for SDK and MCP dispatch paths.
 *
 * Every iteration performs a real SDK request (URL building, header
 * construction, fetch, JSON parsing) plus a real MCP tool dispatch (Zod
 * validation and handler execution) against an in-memory fetch.
 *
 * The last stdout line is JSON: {"opsPerSec": number, "iterations": number}.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const GROUP_BODY = JSON.stringify({
  id: "/subscriptions/s/resourceGroups/rg/providers/Microsoft.SqlVirtualMachine/sqlVirtualMachineGroups/g",
  location: "northeurope",
  name: "g",
  properties: { provisioningState: "Succeeded" },
});

const inMemoryFetch: FetchLike = async () =>
  new Response(GROUP_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: inMemoryFetch, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

const groupToolName = ((): string => {
  const tool = MCP_TOOLS.find((entry) => entry.operationId === "SqlVirtualMachineGroups_Get");
  if (!tool) {
    throw new Error("SqlVirtualMachineGroups_Get tool missing");
  }
  return tool.name;
})();

const groupInput = {
  subscriptionId: "s",
  resourceGroupName: "rg",
  sqlVirtualMachineGroupName: "g",
};
const groupParams = { ...groupInput };

async function run(): Promise<void> {
  for (let index = 0; index < 200; index += 1) {
    await client.sqlVirtualMachineGroupsGet(groupParams);
    await server.callTool(groupToolName, groupInput);
  }

  const iterations = ITERATIONS;
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await client.sqlVirtualMachineGroupsGet(groupParams);
    await server.callTool(groupToolName, groupInput);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
