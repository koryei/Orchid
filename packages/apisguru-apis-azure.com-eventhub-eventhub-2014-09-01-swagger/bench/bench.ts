/**
 * Deterministic micro-benchmark for the Event Hub SDK and MCP dispatch path.
 * Runs entirely against an in-process mock `fetch`; prints one JSON line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const RESOURCE_GROUP = "TestRG";
const NAMESPACE = "azsdktestns";
const ITERATIONS = 10_000;

const PAYLOAD = JSON.stringify({
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.EventHub/namespaces/${NAMESPACE}`,
  name: NAMESPACE,
  type: "Microsoft.EventHub/namespaces",
  location: "westus",
  properties: { status: "Active", enabled: true, provisioningState: "Succeeded" },
});

const mockFetch: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: mockFetch, subscriptionId: SUB_ID, accessToken: "bench-token" });
const server = createMcpServer(client);

const params = { resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE } as const;
const toolInput = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE };

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    const result = await client.getNamespace(params);
    if (result.name !== NAMESPACE) {
      throw new Error("bench: unexpected SDK payload");
    }
    return;
  }
  const result = await server.callTool("namespaces_get", toolInput);
  if (result.isError) {
    throw new Error("bench: MCP dispatch failed");
  }
}

async function run(): Promise<number> {
  await dispatch(0);
  await dispatch(1);
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  return Math.max(1, Math.round((ITERATIONS / elapsedMs) * 1000));
}

const opsPerSec = await run();
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
