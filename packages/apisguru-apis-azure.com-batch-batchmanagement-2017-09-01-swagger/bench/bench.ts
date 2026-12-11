/**
 * Deterministic dispatch micro-benchmark: every iteration walks the full
 * SDK endpoint table (generic request path, URL building, path filling,
 * header assembly, JSON parsing) against an in-process mock fetch, and every
 * tenth iteration calls an MCP tool handler end to end.
 *
 * Prints `{"opsPerSec": N, "iterations": M}` as the last line of output.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer, type McpTool } from "../src/mcp";

const ITERATIONS = 10_000;
const BODY = JSON.stringify({ value: [], ok: true });

const fetchImpl: FetchLike = async () =>
  new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({
  baseUrl: "https://management.azure.com",
  accessToken: "bench-token",
  fetch: fetchImpl,
  maxRetries: 0,
});

const mcp = createMcpServer(client);

const PARAMS = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "bench-rg",
  accountName: "benchacct",
  locationName: "japaneast",
  applicationId: "benchapp",
  version: "1.0",
  certificateName: "SHA1-abcdef",
  poolName: "benchpool",
  ifMatch: "*",
  ifNoneMatch: "*",
  maxresults: 100,
  select: "properties/provisioningState",
  filter: "startswith(name, 'b')",
};

const MCP_INPUT = {
  subscriptionId: PARAMS.subscriptionId,
  resourceGroupName: PARAMS.resourceGroupName,
  accountName: PARAMS.accountName,
  poolName: PARAMS.poolName,
};

const TOOL_NAMES = new Set(["pool_get", "pool_list_by_batch_account", "batch_account_get", "operations_list"]);
const MCP_TOOLS_USED: readonly McpTool[] = mcp.tools.filter((tool) => TOOL_NAMES.has(tool.name));

interface Dispatch {
  readonly run: () => Promise<unknown>;
}

const DISPATCHES: readonly Dispatch[] = SDK_ENDPOINTS.map((endpoint) => {
  const method = (client as unknown as Record<string, (a: unknown, b: unknown) => Promise<unknown>>)[
    methodName(endpoint.operationId)
  ];
  return { run: () => method.call(client, PARAMS, {}) };
});

function methodName(operationId: string): string {
  const [resource, action] = operationId.split("_");
  const head = (resource ?? "").charAt(0).toLowerCase() + (resource ?? "").slice(1);
  if (action === undefined || action.length === 0) {
    return head;
  }
  return `${head}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

async function runOnce(iteration: number): Promise<void> {
  for (const dispatch of DISPATCHES) {
    await dispatch.run();
  }
  if (iteration % 10 === 0) {
    const tool = MCP_TOOLS_USED[iteration % MCP_TOOLS_USED.length];
    if (tool !== undefined) {
      await tool.handler(MCP_INPUT);
    }
  }
}

const started = performance.now();
for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
  await runOnce(iteration);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

console.log(`dispatched ${ITERATIONS} iterations over ${DISPATCHES.length} SDK endpoints in ${elapsedMs.toFixed(1)} ms`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
