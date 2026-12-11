/**
 * Deterministic Storage Sync dispatch benchmark.
 *
 * Runs real SDK request-pipeline dispatches and real MCP tool dispatches
 * against an in-process mock transport, then prints
 * `{"opsPerSec": N, "iterations": M}` as the LAST line of stdout.
 */
import { OrchidClient, SDK_ENDPOINTS, fillPath, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const TARGET_ITERATIONS = 10_000;

const SERVICE_PARAMS: Record<string, string> = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  storageSyncServiceName: "svc",
  serverId: "srv",
  syncGroupName: "sg",
  cloudEndpointName: "cep",
  serverEndpointName: "sep",
  workflowId: "wf",
  locationName: "westus",
};

/** Operations that carry a JSON request body. */
const BODY_ROUTES = new Set([
  "StorageSyncServices_CheckNameAvailability",
  "StorageSyncServices_Create",
  "StorageSyncServices_Update",
  "RegisteredServers_Create",
  "RegisteredServers_triggerRollover",
  "SyncGroups_Create",
  "CloudEndpoints_Create",
  "CloudEndpoints_PostBackup",
  "CloudEndpoints_PostRestore",
  "CloudEndpoints_PreBackup",
  "CloudEndpoints_PreRestore",
  "ServerEndpoints_Create",
  "ServerEndpoints_Update",
  "ServerEndpoints_recallAction",
]);

/** Bodies that satisfy the strict per-tool Zod schema; optional bodies are omitted. */
const TOOL_BODIES: Record<string, unknown> = {
  StorageSyncServices_CheckNameAvailability: {
    name: "svc",
    type: "Microsoft.StorageSync/storageSyncServices",
  },
  StorageSyncServices_Create: { location: "westus" },
};

const RESPONSE_BODY = JSON.stringify({ value: [{ name: "svc", type: "Microsoft.StorageSync/storageSyncServices" }] });

/** In-process transport: never touches the network, always succeeds. */
const mockFetch: FetchLike = async () => new Response(RESPONSE_BODY, { status: 200 });

const client = new OrchidClient({ fetch: mockFetch, accessToken: "bench-token", maxRetries: 0 });
const tools = createMcpTools(client);

/** MCP inputs derived from each tool's path parameters plus its minimal body. */
const toolInputs = tools.map((tool) => {
  const input: Record<string, unknown> = {};
  for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
    const name = String(match[1]);
    input[name] = SERVICE_PARAMS[name] ?? "x";
  }
  const body = TOOL_BODIES[tool.operationId];
  if (body !== undefined) {
    input.body = body;
  }
  return input;
});

async function bench(label: string, work: () => Promise<unknown>, iterations: number): Promise<number> {
  for (let i = 0; i < Math.min(iterations, 200); i++) {
    await work();
  }
  const started = performance.now();
  for (let i = 0; i < iterations; i++) {
    await work();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);
  process.stderr.write(`${label}: ${iterations} iterations in ${elapsedMs.toFixed(1)}ms\n`);
  return opsPerSec;
}

const endpointCount = SDK_ENDPOINTS.length;
let dispatch = 0;

const sdkOps = await bench(
  "sdk-dispatch",
  async () => {
    const endpoint = SDK_ENDPOINTS[dispatch % endpointCount];
    dispatch += 1;
    if (!endpoint) {
      throw new Error("empty endpoint table");
    }
    const path = fillPath(endpoint.path, SERVICE_PARAMS);
    const body = BODY_ROUTES.has(endpoint.operationId) ? { location: "westus" } : undefined;
    await client.req(endpoint.method, path, {}, undefined, body);
  },
  TARGET_ITERATIONS
);

let toolDispatch = 0;

const mcpOps = await bench(
  "mcp-dispatch",
  async () => {
    const index = toolDispatch % tools.length;
    toolDispatch += 1;
    const tool = tools[index];
    const input = toolInputs[index];
    if (!tool || !input) {
      throw new Error("empty tool table");
    }
    const result = await tool.handler(input);
    if (result.isError) {
      throw new Error(`MCP dispatch failed: ${result.content[0]?.text ?? "unknown"}`);
    }
  },
  TARGET_ITERATIONS
);

const iterations = TARGET_ITERATIONS * 2;
const opsPerSec = Math.round((sdkOps + mcpOps) / 2);

console.log(JSON.stringify({ opsPerSec, iterations, sdkOpsPerSec: sdkOps, mcpOpsPerSec: mcpOps }));
