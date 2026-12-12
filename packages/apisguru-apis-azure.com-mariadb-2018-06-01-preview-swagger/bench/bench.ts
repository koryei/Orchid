import { MariaDBClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "testrg";
const SERVER = "mariadbtestsvc1";
const ROUNDS = 2_000;
const DISPATCHES_PER_ROUND = 5;

const okFetch: FetchLike = async () =>
  new Response(JSON.stringify({ value: [{ name: SERVER }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new MariaDBClient({ fetch: okFetch, token: "bench-token", maxRetries: 0 });
const mcp = createMcpServer(client);

async function sdkDispatch(): Promise<void> {
  await client.listServers(SUBSCRIPTION);
  await client.getServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
  await client.listDatabases(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
}

async function mcpDispatch(): Promise<void> {
  await mcp.callTool("operations_list", {});
  await mcp.callTool("servers_get", {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serverName: SERVER,
  });
}

/** One measured round: three SDK dispatches plus two MCP dispatches. */
async function round(): Promise<void> {
  await sdkDispatch();
  await mcpDispatch();
}

for (let index = 0; index < 20; index += 1) {
  await round();
}

const started = performance.now();
for (let index = 0; index < ROUNDS; index += 1) {
  await round();
}
const elapsedMs = performance.now() - started;
const iterations = ROUNDS * DISPATCHES_PER_ROUND;
const opsPerSec = Math.round(iterations / (elapsedMs / 1000));

console.log(
  `bench: ${iterations} dispatches in ${elapsedMs.toFixed(1)} ms (${opsPerSec} dispatches/s)`
);
console.log(JSON.stringify({ opsPerSec, iterations }));
