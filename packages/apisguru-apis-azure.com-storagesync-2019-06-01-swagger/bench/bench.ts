/**
 * Deterministic micro-benchmark for the Storage Sync SDK and MCP dispatch path.
 *
 * Every iteration performs one real `OrchidClient.call` (URL building, path
 * expansion, header sanitising, JSON parsing) plus one real MCP tool handler
 * invocation against an in-process fetch stub, then prints the throughput as
 * the last line of stdout.
 */

import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const LOOPS = 6000;

const PAYLOAD = JSON.stringify({ value: [{ name: "Microsoft.StorageSync/storageSyncServices/read" }] });

const fetchStub: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const PATH_VALUES: Readonly<Record<string, string>> = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-bench",
  locationName: "westus",
  storageSyncServiceName: "sss-bench",
  syncGroupName: "sg-bench",
  cloudEndpointName: "ce-bench",
  serverEndpointName: "se-bench",
  serverId: "11111111-1111-1111-1111-111111111111",
  workflowId: "wf-bench",
  operationId: "op-bench",
};

/** Path parameter values for a template. */
function paramsFor(path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1] ?? "";
    out[name] = PATH_VALUES[name] ?? "bench";
  }
  return out;
}

const client = new OrchidClient({ fetch: fetchStub, accessToken: "bench-token" });
const tools = createMcpTools(client);

interface ToolDispatch {
  readonly name: string;
  readonly input: Record<string, string>;
}

const toolDispatches: readonly ToolDispatch[] = tools.map((tool) => ({
  name: tool.name,
  input: { ...paramsFor(tool.path), apiVersion: "2019-06-01" },
}));

let dispatches = 0;
const started = performance.now();

for (let loop = 0; loop < LOOPS; loop += 1) {
  const endpoint = SDK_ENDPOINTS[loop % SDK_ENDPOINTS.length];
  if (endpoint === undefined) {
    break;
  }
  await client.call(endpoint.operationId, paramsFor(endpoint.path));
  dispatches += 1;

  const tool = tools[loop % tools.length];
  const input = toolDispatches[loop % toolDispatches.length];
  if (tool !== undefined && input !== undefined) {
    const result = await tool.handler(input.input);
    if (result.isError === true) {
      throw new Error(`MCP dispatch failed for ${input.name}`);
    }
    dispatches += 1;
  }
}

const elapsedMs = Math.max(performance.now() - started, 0.001);
const opsPerSec = Math.round(dispatches / (elapsedMs / 1000));

console.log(JSON.stringify({ opsPerSec, iterations: dispatches }));
