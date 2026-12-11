/**
 * Deterministic micro-benchmark for the SDK + MCP dispatch hot path.
 *
 * Runs >= 10000 end-to-end dispatches against an in-memory transport and
 * prints a single JSON line: {"opsPerSec": number, "iterations": number}.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const PAYLOAD = JSON.stringify({
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.BotService/botServices/mybot",
  location: "global",
  name: "mybot",
  properties: { displayName: "My Bot", msaAppId: "msa-app-id" },
  type: "Microsoft.BotService/botServices",
});

const transport: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const server = createMcpServer(new OrchidClient({ fetch: transport }));

const INPUT = { subscriptionId: "sub", resourceGroupName: "rg", resourceName: "mybot" };

const start = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  const result = await server.callTool("bots_get", INPUT);
  if (result.isError === true) {
    throw new Error("bench dispatch failed");
  }
}
const elapsedMs = performance.now() - start;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
