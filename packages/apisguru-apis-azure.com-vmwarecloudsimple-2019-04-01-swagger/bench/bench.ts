/**
 * Deterministic micro-benchmark: real SDK dispatch (URL building, path
 * interpolation, header assembly, response parsing) plus real MCP tool
 * dispatch (Zod validation + handler execution) against an in-memory fetch.
 *
 * Prints one JSON line: {"opsPerSec": N, "iterations": M}
 */
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;

const response = new Response(JSON.stringify({ value: [], name: "vm-1" }), {
  status: 200,
  headers: { "Content-Type": "application/json" },
});

const fetchStub = async (): Promise<Response> => response.clone();

const client = new OrchidClient({ fetch: fetchStub, accessToken: "bench-token" });
const mcp = createMcpServer(client);

const vmParams = { subscriptionId: "sub", resourceGroupName: "rg", virtualMachineName: "vm-1" };
const tool = mcp.tools.find((entry) => entry.name === "virtual_machines_get");

async function run(): Promise<number> {
  if (!tool) {
    throw new Error("benchmark tool missing");
  }
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.virtualMachinesGet(vmParams);
    await client.virtualMachinesListByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      filter: "name eq 'vm-1'",
      top: 5,
    });
    await tool.handler(vmParams);
  }
  return ITERATIONS * 3;
}

const started = performance.now();
const iterations = await run();
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
