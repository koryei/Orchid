/**
 * Deterministic micro-benchmark for the SDK/MCP dispatch hot path: URL
 * construction, path templating, body sanitising and MCP tool lookup run
 * entirely against an in-memory fetch so the number reflects real dispatch
 * work rather than network latency. The last stdout line is machine-readable.
 */
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const WARMUP = 1_000;

const PARAMS = { subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" };
const BODY = {
  targetResourceId: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1",
  properties: { storageId: "st1", storagePath: "https://example.test/blob" },
};

function memoryFetch(): () => Promise<Response> {
  const payload = JSON.stringify({ code: "UnHealthy", results: [] });
  return async () => new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });
}

async function dispatch(client: OrchidClient, server: ReturnType<typeof createMcpServer>, index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.networkWatchersGetTroubleshooting(PARAMS, BODY);
    return;
  }
  await server.callTool("network_watchers_get_troubleshooting", { ...PARAMS, body: BODY });
}

async function run(iterations: number): Promise<void> {
  const client = new OrchidClient({ fetch: memoryFetch(), maxRetries: 0 });
  const server = createMcpServer(client);
  for (let index = 0; index < iterations; index += 1) {
    await dispatch(client, server, index);
  }
}

await run(WARMUP);
const started = performance.now();
await run(ITERATIONS);
const seconds = (performance.now() - started) / 1000;
const opsPerSec = Math.round(ITERATIONS / seconds);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
