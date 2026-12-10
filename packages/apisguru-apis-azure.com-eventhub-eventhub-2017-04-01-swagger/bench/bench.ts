/**
 * Deterministic micro-benchmark for the Event Hubs SDK and MCP dispatcher.
 *
 * Runs real request pipelines (URL building, path encoding, header assembly,
 * payload validation, JSON decoding, MCP Zod validation) against an in-memory
 * mock transport and prints `{"opsPerSec": N, "iterations": M}`.
 */
import { EventHubClient, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const ITERATIONS = 12_000;
const WARMUP = 1_000;
const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg-eventhub";
const NS = "sdk-Namespace-5849";
const HUB = "sdk-EventHub-10";

const PAYLOAD = new TextEncoder().encode(
  JSON.stringify({ value: [{ name: "sdk-EventHub-10", properties: { partitionCount: 4 } }] })
);

const mockFetch: FetchLike = async () =>
  new Response(PAYLOAD, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new EventHubClient({ fetch: mockFetch, token: "bench-token" });
const tools = createMcpTools(client);

function requireTool(name: string): McpTool {
  const found = tools.find((tool) => tool.name === name);
  if (!found) {
    throw new Error(`benchmark requires the ${name} MCP tool`);
  }
  return found;
}

const listTool = requireTool("event_hubs_list_by_namespace");
const getTool = requireTool("event_hubs_get");

const listInput = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  namespaceName: NS,
  eventHubName: HUB,
  top: 10,
};

const getInput = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  namespaceName: NS,
  eventHubName: HUB,
};

async function dispatch(index: number): Promise<void> {
  switch (index % 4) {
    case 0:
      await client.listEventHubs(SUB, RG, NS, { skip: index % 7, top: 20 });
      return;
    case 1:
      await client.getEventHub(SUB, RG, NS, HUB);
      return;
    case 2:
      await listTool.handler(listInput);
      return;
    default:
      await getTool.handler(getInput);
  }
}

async function run(count: number, offset: number): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await dispatch(offset + i);
  }
}

await run(WARMUP, 0);

const started = performance.now();
await run(ITERATIONS, WARMUP);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1_000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
