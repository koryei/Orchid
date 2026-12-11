import {
  OrchidClient,
  type FetchLike,
  type NetworkWatcherParams,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const WATCHER_PARAMS: NetworkWatcherParams = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  networkWatcherName: "nw1",
};

const PAYLOAD = JSON.stringify({
  name: "nw1",
  location: "eastus",
  properties: { provisioningState: "Succeeded" },
});

/** In-memory mock transport: no sockets, deterministic response per call. */
const mockFetch: FetchLike = async () =>
  new Response(PAYLOAD, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: mockFetch, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    const watcher = await client.networkWatchersGet(WATCHER_PARAMS);
    if (watcher.name !== "nw1") {
      throw new Error("SDK dispatch mismatch");
    }
    return;
  }
  const result = await server.callTool("network_watchers_get", WATCHER_PARAMS);
  if (result.isError) {
    throw new Error("MCP dispatch mismatch");
  }
}

async function main(): Promise<void> {
  await dispatch(0);
  await dispatch(1);

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
