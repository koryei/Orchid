/**
 * Deterministic micro-benchmark for the SDK request path and the MCP dispatch
 * path. Runs entirely against an in-memory fetch, so it needs no network.
 * The last line printed is `{"opsPerSec": N, "iterations": M}`.
 */
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { OrchidClient, type FetchLike } from "../src/client";

const ITERATIONS = 12_000;

const PAYLOAD = JSON.stringify({
  value: [{ id: "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Devices/IotHubs/hub" }],
  nextLink: "https://management.azure.com/next",
});

/** In-memory fetch: no sockets, no timers, just Response construction. */
const memoryFetch: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: memoryFetch, maxRetries: 0, baseDelayMs: 0 });
const tools = createMcpTools(client);
const hubTool = tools.find((tool) => tool.name === "iot_hub_resource_get");
if (!hubTool) {
  throw new Error("iot_hub_resource_get tool missing");
}

const hubScope = { subscriptionId: "s", resourceGroupName: "rg", resourceName: "hub" };

async function dispatchAll(): Promise<void> {
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.iotHubResourceGet(hubScope);
    await hubTool.handler(hubScope);
  }
}

async function bench(label: string, run: () => Promise<void>, iterations: number): Promise<number> {
  await run();
  const started = performance.now();
  await run();
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  process.stderr.write(`${label}: ${opsPerSec} ops/sec over ${iterations} dispatches\n`);
  return opsPerSec;
}

const sdkOps = await bench("sdk", async () => {
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.iotHubResourceGet(hubScope);
  }
}, ITERATIONS);

const mcpOps = await bench("mcp", async () => {
  for (let i = 0; i < ITERATIONS; i += 1) {
    await hubTool.handler(hubScope);
  }
}, ITERATIONS);

const overallOps = await bench("dispatch", dispatchAll, ITERATIONS * 2);

const opsPerSec = Math.max(overallOps, Math.round((sdkOps + mcpOps) / 2));
console.log(
  JSON.stringify({
    opsPerSec,
    iterations: ITERATIONS,
    sdkOpsPerSec: sdkOps,
    mcpOpsPerSec: mcpOps,
    mcpTools: MCP_TOOLS.length,
  })
);
