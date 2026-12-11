/**
 * Deterministic micro-benchmark for the NotificationHubs SDK and MCP dispatch.
 *
 * Runs a fixed in-memory fetch (no network) so the numbers are stable, and
 * prints `{"opsPerSec": number, "iterations": number}` as its last line.
 */
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const params = {
  subscriptionId: "sub-bench",
  resourceGroupName: "rg-bench",
  namespaceName: "ns-bench",
  notificationHubName: "hub-bench",
  authorizationRuleName: "rule-bench",
};

const payload = JSON.stringify({ value: [{ name: "ns-bench" }], nextLink: "" });

const inMemoryFetch = async (): Promise<Response> =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: inMemoryFetch, subscriptionId: params.subscriptionId });
const server = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  const lane = index % 4;
  if (lane === 0) {
    await client.namespacesGet(params);
    return;
  }
  if (lane === 1) {
    await client.notificationHubsList(params);
    return;
  }
  if (lane === 2) {
    await client.notificationHubsListKeys(params);
    return;
  }
  const result = await server.callTool("namespaces_list", {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
  });
  if (result.isError === true) {
    throw new Error("MCP dispatch failed during benchmark");
  }
}

async function main(): Promise<void> {
  await dispatch(0);
  await dispatch(3);
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
