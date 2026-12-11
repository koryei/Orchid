/**
 * Deterministic micro-benchmark over real SDK and MCP dispatch paths:
 * URL building, path encoding, query sanitising, JSON guards, Zod validation
 * and tool handler dispatch, all against an in-memory transport.
 *
 * Prints `{"opsPerSec": N, "iterations": M}` as its last line.
 */
import { IotDpsClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools, MCP_TOOLS } from "../src/mcp";

const ITERATIONS = 10_000;
const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", provisioningServiceName: "dps1" };
const PAYLOAD = JSON.stringify({ value: [{ name: "dps1", location: "eastus" }] });

const transport: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new IotDpsClient({ fetch: transport, accessToken: "bench-token", maxRetries: 0 });
const tools = createMcpTools(client);
const server = createMcpServer(client);

const TOOL_INPUTS: Readonly<Record<string, unknown>> = {
  operations_list: {},
  list_by_subscription: { subscriptionId: "sub" },
  list_by_resource_group: { subscriptionId: "sub", resourceGroupName: "rg" },
  list_keys: PARAMS,
};

/** Synchronous, allocation-bounded work measured in the tight loop. */
function syncWork(index: number): void {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (endpoint === undefined) {
    return;
  }
  client.buildUrl(endpoint.path, { "api-version": "2017-11-15" });
  const tool = MCP_TOOLS[index % MCP_TOOLS.length];
  if (tool !== undefined) {
    tool.inputSchema.safeParse(TOOL_INPUTS[tool.name] ?? {});
  }
}

async function asyncWork(index: number): Promise<void> {
  const tool = tools[index % tools.length];
  if (tool === undefined) {
    return;
  }
  const input = TOOL_INPUTS[tool.name];
  if (input === undefined) {
    await tool.handler({ subscriptionId: "sub" });
    return;
  }
  await tool.handler(input);
}

async function main(): Promise<void> {
  const syncStart = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    syncWork(i);
  }
  const syncElapsed = performance.now() - syncStart;

  const dispatchStart = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await asyncWork(i);
  }
  const dispatchElapsed = performance.now() - dispatchStart;

  await server.callTool("list_by_subscription", { subscriptionId: "sub" });

  const elapsed = syncElapsed + dispatchElapsed;
  const opsPerSec = Math.round((ITERATIONS * 2 * 1000) / Math.max(elapsed, 0.001));
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
