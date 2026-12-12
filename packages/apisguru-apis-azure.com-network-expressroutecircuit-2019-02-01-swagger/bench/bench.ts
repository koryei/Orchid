import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, type McpTool } from "../src/mcp";

/**
 * Dispatch benchmark: every one of the 26 SDK methods and every MCP tool is
 * driven through a zero-latency in-process fetch, so the number measures the
 * SDK/MCP dispatch cost (routing, guards, JSON handling) and not the network.
 * The last stdout line is the machine-readable metric.
 */

const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const SDK_ITERATIONS = 10_000;
const MCP_ITERATIONS = 10_000;

const RESPONSE_BODY = JSON.stringify({
  value: [{ id: "/subscriptions/x", name: "bench", properties: { provisioningState: "Succeeded" } }],
  primarybytesIn: 1,
  primarybytesOut: 2,
});

const benchFetch: FetchLike = async () =>
  new Response(RESPONSE_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({
  fetch: benchFetch,
  subscriptionId: SUB_ID,
  accessToken: "bench-token",
  maxRetries: 0,
});

const params = {
  resourceGroupName: "rg1",
  circuitName: "circuitName",
  peeringName: "AzurePrivatePeering",
  connectionName: "connectionName",
  devicePath: "primary",
  authorizationName: "authorizationName",
};

type Dispatch = (target: OrchidClient) => Promise<unknown>;

/** One entry per SDK method, in ROUTES order. */
const dispatches: readonly Dispatch[] = [
  (c) => c.listAllExpressRouteCircuits(),
  (c) => c.listExpressRouteServiceProviders(),
  (c) => c.listExpressRouteCircuitsInResourceGroup("rg1"),
  (c) => c.getExpressRouteCircuit(params),
  (c) => c.createOrUpdateExpressRouteCircuit(params, { location: "westus" }),
  (c) => c.updateExpressRouteCircuitTags(params, { tags: { tag1: "value1" } }),
  (c) => c.deleteExpressRouteCircuit(params),
  (c) => c.listExpressRouteCircuitAuthorizations(params),
  (c) => c.getExpressRouteCircuitAuthorization(params),
  (c) => c.createOrUpdateExpressRouteCircuitAuthorization(params, { name: "authorizationName" }),
  (c) => c.deleteExpressRouteCircuitAuthorization(params),
  (c) => c.listExpressRouteCircuitPeerings(params),
  (c) => c.getExpressRouteCircuitPeering(params),
  (c) => c.createOrUpdateExpressRouteCircuitPeering(params, { name: "AzurePrivatePeering" }),
  (c) => c.deleteExpressRouteCircuitPeering(params),
  (c) => c.listExpressRouteCircuitArpTable(params),
  (c) => c.listExpressRouteCircuitConnections(params),
  (c) => c.getExpressRouteCircuitConnection(params),
  (c) => c.createOrUpdateExpressRouteCircuitConnection(params, { name: "connectionName" }),
  (c) => c.deleteExpressRouteCircuitConnection(params),
  (c) => c.listPeerExpressRouteCircuitConnections(params),
  (c) => c.getPeerExpressRouteCircuitConnection(params),
  (c) => c.listExpressRouteCircuitRoutesTable(params),
  (c) => c.listExpressRouteCircuitRoutesTableSummary(params),
  (c) => c.getExpressRouteCircuitPeeringStats(params),
  (c) => c.getExpressRouteCircuitStats(params),
];

/** Required path keys of a tool, taken from its own path template. */
function pathInput(path: string): Record<string, unknown> {
  const input: Record<string, unknown> = { subscriptionId: SUB_ID };
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1] ?? "";
    if (key === "subscriptionId") {
      continue;
    }
    input[key] = key === "resourceGroupName" ? "rg1" : `bench-${key}`;
  }
  return input;
}

/** Optional body keys a write tool may require, tried in order. */
const BODY_CANDIDATES: readonly Record<string, unknown>[] = [
  {},
  { circuit: { location: "westus" } },
  { parameters: { tags: { tag1: "value1" } } },
  { peering: { name: "AzurePrivatePeering" } },
  { connection: { name: "connectionName" } },
  { authorization: { name: "authorizationName" } },
];

/** Smallest input that the tool's own strict schema accepts. */
function buildInput(tool: McpTool): Record<string, unknown> {
  const base = pathInput(tool.path);
  for (const candidate of BODY_CANDIDATES) {
    const attempt: Record<string, unknown> = { ...base, ...candidate };
    if (tool.inputSchema.safeParse(attempt).success) {
      return attempt;
    }
  }
  throw new Error(`no valid bench input for tool ${tool.name}`);
}

async function run(): Promise<void> {
  const server = createMcpServer(client);
  const tools = server.tools;
  const inputs = tools.map((tool) => buildInput(tool));
  let iterations = 0;
  const started = performance.now();

  for (let i = 0; i < SDK_ITERATIONS; i += 1) {
    const dispatch = dispatches[i % dispatches.length];
    if (!dispatch) {
      throw new Error("dispatch table is empty");
    }
    await dispatch(client);
    iterations += 1;
  }

  for (let i = 0; i < MCP_ITERATIONS; i += 1) {
    const tool = tools[i % tools.length];
    const input = inputs[i % inputs.length];
    if (!tool || !input) {
      throw new Error("tool catalogue is empty");
    }
    const result = await tool.handler(input);
    if (result.isError) {
      throw new Error(`bench tool failed: ${tool.name}`);
    }
    iterations += 1;
  }

  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

run().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
