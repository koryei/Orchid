/**
 * Deterministic micro-benchmark for SDK and MCP dispatch.
 *
 * Runs at least 10,000 real dispatches against an in-process fetch stub and
 * prints `{"opsPerSec": N, "iterations": M}` as its last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;
const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "myResourceGroup";
const REG = "myRegistry";
const BASE = { subscriptionId: SUB, resourceGroupName: RG, registryName: REG };

const body = JSON.stringify({ location: "westus", name: REG, sku: { name: "Standard" } });

const fastFetch: FetchLike = async () => new Response(body, { status: 200 });

const client = new OrchidClient({ fetch: fastFetch, accessToken: "bench-token" });
const tools = createMcpTools(client);
const server = createMcpServer(client);
const getTool = tools.find((entry) => entry.name === "registries_get");
if (!getTool) {
  throw new Error("registries_get tool missing");
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await client.registriesGet(BASE);
  await client.operationsList();
  await getTool.handler(BASE);
  if (index % 10 === 0) {
    await server.callTool("webhooks_ping", { ...BASE, webhookName: "myWebhook" });
  }
}
const elapsedMs = performance.now() - started;
const iterations = ITERATIONS * 3 + ITERATIONS / 10;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
