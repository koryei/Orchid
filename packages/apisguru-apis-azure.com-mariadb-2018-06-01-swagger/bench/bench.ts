/**
 * Deterministic micro-benchmark for the MariaDB SDK + MCP dispatch surface.
 *
 * Runs >= 10000 real dispatch iterations (URL building, header assembly,
 * fetch/response handling and MCP tool routing all execute) and prints
 * `{"opsPerSec": number, "iterations": number}` on the last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;

const SERVER_BODY = JSON.stringify({
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/srv",
  location: "westus",
  name: "srv",
  properties: { administratorLogin: "cloudsa", sslEnforcement: "Enabled", version: "5.7" },
  type: "Microsoft.DBforMariaDB/servers",
});

const fastFetch: FetchLike = async () =>
  new Response(SERVER_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ accessToken: "bench-token", fetch: fastFetch, maxRetries: 0 });
const tools = createMcpTools(client);
const serversGet = tools.find((tool) => tool.name === "servers_get");
if (!serversGet) {
  throw new Error("servers_get tool missing");
}

const params = { subscriptionId: "sub", resourceGroupName: "rg", serverName: "srv" };

// Warm-up so the measured window is steady-state.
for (let i = 0; i < 500; i += 1) {
  await client.serversGet(params);
  await serversGet.handler(params);
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await client.serversGet(params);
  await serversGet.handler(params);
}
const elapsedMs = performance.now() - started;

const operations = ITERATIONS * 2;
const opsPerSec = Math.round((operations * 1000) / Math.max(elapsedMs, 0.001));

console.log(JSON.stringify({ opsPerSec, iterations: operations }));
