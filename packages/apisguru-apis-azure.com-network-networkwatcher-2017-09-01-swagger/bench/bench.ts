/**
 * Deterministic micro-benchmark for the Network Watcher SDK and MCP dispatch.
 *
 * Runs >= 10000 real SDK + MCP dispatch iterations against an in-process mock
 * HTTP transport and prints a single JSON line: {"opsPerSec": N, "iterations": M}.
 */
import { NetworkWatcherClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const WATCHER = "nw1";
const ITERATIONS = 12_000;

const TRANSPORT: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const body = url.pathname.endsWith("/packetCaptures")
    ? { value: [{ name: "pc1" }] }
    : { name: WATCHER, location: "eastus", tags: {} };
  return new Response(JSON.stringify(body), { status: 200 });
};

async function main(): Promise<void> {
  const client = new NetworkWatcherClient({ fetch: TRANSPORT, token: "bench-token" });
  const server = createMcpServer(client);

  const dispatch = async (index: number): Promise<void> => {
    if (index % 2 === 0) {
      await client.getNetworkWatcher(SUBSCRIPTION, RG, WATCHER);
      await server.callTool("network_watchers_get", {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RG,
        networkWatcherName: WATCHER,
      });
    } else {
      await client.listPacketCaptures(SUBSCRIPTION, RG, WATCHER);
      await server.callTool("packet_captures_list", {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RG,
        networkWatcherName: WATCHER,
      });
    }
  };

  let iterations = 0;
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
    iterations += 2;
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
