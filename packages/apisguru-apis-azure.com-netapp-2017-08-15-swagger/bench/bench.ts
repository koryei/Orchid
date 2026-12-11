/**
 * Deterministic micro-benchmark for the NetApp SDK and MCP dispatch paths.
 *
 * Runs at least 10,000 real dispatches against an in-memory fetch double and
 * prints a JSON metrics line (`{"opsPerSec": N, "iterations": M}`) as the last
 * line of stdout.
 */
import { NetAppClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const SCOPE = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-netapp",
  accountName: "account1",
};
const VOLUME_SCOPE = { ...SCOPE, poolName: "pool1", volumeName: "volume1" };

const PAYLOAD = JSON.stringify({
  value: [{ id: "/volumes/volume1", location: "eastus", properties: { creationToken: "token" } }],
});

const memoryFetch: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

async function main(): Promise<void> {
  const client = new NetAppClient({ fetch: memoryFetch, token: "bench-token" });
  const mcp = createMcpServer(client);
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    if (index % 2 === 0) {
      await client.listVolumes(VOLUME_SCOPE);
    } else {
      await mcp.callTool("volumes_list", VOLUME_SCOPE);
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
