/**
 * Deterministic micro-benchmark: dispatches real SDK calls and real MCP tool
 * handlers against an in-memory mock transport and prints the JSON metrics on
 * the last line: {"opsPerSec": number, "iterations": number}.
 */

import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const BASE_URL = "https://management.azure.com";

const PARAMS = {
  subscriptionId: "d18d258f-bdba-4de1-8b51-e79d6c181d5e",
  resourceGroupName: "orchid-rg",
  profileName: "orchid-profile",
  endpointName: "orchid-endpoint",
} as const;

const PAYLOAD = JSON.stringify({
  id: "/subscriptions/sub/resourceGroups/orchid-rg/providers/Microsoft.Cdn/profiles/orchid-profile",
  name: "orchid-profile",
  location: "WestCentralUs",
  sku: { name: "Standard_Verizon" },
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
});

const fastFetch: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fastFetch, accessToken: "benchmark-token", baseUrl: BASE_URL });
const server = createMcpServer(client);

const toolNames = server.listTools().map((tool) => tool.name);

async function dispatch(index: number): Promise<void> {
  if (index % 4 === 0) {
    await client.profilesGet(PARAMS);
    return;
  }
  if (index % 4 === 1) {
    await client.endpointsGet(PARAMS);
    return;
  }
  if (index % 4 === 2) {
    const name = toolNames[index % toolNames.length] ?? "profiles_get";
    await server.callTool(name, PARAMS);
    return;
  }
  await client.profilesListByResourceGroup(PARAMS);
}

async function main(): Promise<void> {
  for (let index = 0; index < 200; index += 1) {
    await dispatch(index);
  }

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  console.log(
    JSON.stringify({ opsPerSec, iterations: ITERATIONS, tools: toolNames.length, elapsedMs: Math.round(elapsedMs) })
  );
}

await main();
