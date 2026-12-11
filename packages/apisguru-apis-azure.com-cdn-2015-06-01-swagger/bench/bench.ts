/**
 * Deterministic micro-benchmark for the Azure CDN SDK and MCP server.
 *
 * Every iteration performs a real SDK dispatch (path interpolation, query
 * building, header hardening, JSON body serialisation and response parsing)
 * plus a real MCP tool dispatch (Zod validation and handler execution) against
 * an in-memory fetch implementation. The final line is machine readable:
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;

const PROFILE_JSON = JSON.stringify({
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Cdn/profiles/cdn",
  name: "cdn",
  type: "Microsoft.Cdn/profiles",
  location: "westus",
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
});

const fetchImpl: FetchLike = async () =>
  new Response(PROFILE_JSON, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({
  fetch: fetchImpl,
  accessToken: "bench-token",
  maxRetries: 0,
});

const mcp = createMcpServer(client);

const TOOL_INPUT = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  profileName: "cdn",
};

for (let index = 0; index < 500; index += 1) {
  client.buildUrl("/providers/Microsoft.Cdn/operations", { "api-version": "2015-06-01" });
}
await client.profilesGet(TOOL_INPUT);
await mcp.callTool("profiles_get", TOOL_INPUT);

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await client.profilesGet(TOOL_INPUT);
  const toolResult = await mcp.callTool("profiles_get", TOOL_INPUT);
  if (toolResult.isError === true) {
    throw new Error("benchmark tool dispatch failed");
  }
  client.buildUrl("/providers/Microsoft.Cdn/operations", { "api-version": "2015-06-01" });
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
