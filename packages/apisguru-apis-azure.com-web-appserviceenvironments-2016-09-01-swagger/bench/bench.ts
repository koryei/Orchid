/**
 * Deterministic micro-benchmark for the Azure App Service Environments SDK and
 * semantic MCP server. Every iteration performs real SDK URL construction plus
 * a real MCP tool dispatch through Zod validation and the SDK request pipeline
 * against an in-memory mock transport.
 *
 * Prints one JSON line: {"opsPerSec": number, "iterations": number}
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike, type PathValue } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;
const WARMUP = 500;
const SUBSCRIPTION_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "bench-rg";
const ENVIRONMENT_NAME = "bench-ase";
const WORKER_POOL_NAME = "default";
const INSTANCE_NAME = "10.0.0.1";
const DIAGNOSTICS_NAME = "insights";

const COLLECTION_BODY = JSON.stringify({
  value: [{ name: ENVIRONMENT_NAME, location: "westus", properties: { status: "Ready" } }],
});

/** In-memory transport that answers every request instantly, without sockets. */
const memoryFetch: FetchLike = async () =>
  new Response(COLLECTION_BODY, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({
  fetch: memoryFetch,
  subscriptionId: SUBSCRIPTION_ID,
  accessToken: "bench-token",
  maxRetries: 0,
  baseDelayMs: 0,
});

const server = createMcpServer(client);
const tools = createMcpTools(client);
const toolCount = tools.length;
const endpointCount = SDK_ENDPOINTS.length;

if (toolCount !== endpointCount) {
  throw new Error(`MCP tool count ${toolCount} does not match endpoint count ${endpointCount}`);
}

const pathParams: Record<string, PathValue> = {
  subscriptionId: SUBSCRIPTION_ID,
  resourceGroupName: RESOURCE_GROUP,
  name: ENVIRONMENT_NAME,
  workerPoolName: WORKER_POOL_NAME,
  instance: INSTANCE_NAME,
  diagnosticsName: DIAGNOSTICS_NAME,
};

const environmentScope = {
  subscriptionId: SUBSCRIPTION_ID,
  resourceGroupName: RESOURCE_GROUP,
  name: ENVIRONMENT_NAME,
};
const workerPoolScope = { ...environmentScope, workerPoolName: WORKER_POOL_NAME };
const instanceScope = { ...workerPoolScope, instance: INSTANCE_NAME, details: true };

async function dispatch(index: number): Promise<void> {
  switch (index % 6) {
    case 0: {
      const endpoint = SDK_ENDPOINTS[index % endpointCount];
      if (!endpoint) {
        throw new Error("endpoint table is empty");
      }
      const url = client.buildUrl(endpoint.path, pathParams, { details: true, "$filter": "name.value eq 'Cpu'" });
      if (!url.pathname.startsWith("/subscriptions/")) {
        throw new Error("unexpected URL");
      }
      return;
    }
    case 1:
      await server.callTool("ase_list", { subscriptionId: SUBSCRIPTION_ID });
      return;
    case 2:
      await server.callTool("ase_get", environmentScope);
      return;
    case 3:
      await server.callTool("ase_list_worker_pool_instance_metrics", instanceScope);
      return;
    case 4:
      await server.callTool("ase_list_multi_role_metrics", { ...environmentScope, timeGrain: "PT1M", details: true });
      return;
    default:
      await server.callTool("ase_list_web_worker_metrics", { ...workerPoolScope, filter: "name.value eq 'Cpu'" });
  }
}

async function runIterations(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await dispatch(index);
  }
}

await runIterations(WARMUP);

const startedAt = performance.now();
await runIterations(ITERATIONS);
const elapsedMs = performance.now() - startedAt;
const opsPerSec = elapsedMs > 0 ? (ITERATIONS / elapsedMs) * 1000 : ITERATIONS * 1000;

console.log(JSON.stringify({ opsPerSec: Math.round(opsPerSec), iterations: ITERATIONS }));
