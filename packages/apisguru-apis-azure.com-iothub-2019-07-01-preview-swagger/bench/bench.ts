/**
 * Deterministic micro-benchmark for the IoT Hub SDK and MCP dispatch path.
 *
 * Every iteration performs a real URL build, request dispatch through an
 * in-process fetch, JSON parse and MCP tool schema validation, so the number
 * reflects actual SDK work rather than an empty loop.
 *
 * Prints `{"opsPerSec": N, "iterations": M}` as its last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const ITERATIONS = 20_000;
const WARMUP = 1_000;

const HUB_PARAMS = {
  subscriptionId: "91d12660-3dec-467a-be2a-213b5544ddc0",
  resourceGroupName: "benchGroup",
  resourceName: "benchHub",
} as const;

const HUB_BODY = JSON.stringify({
  id: "bench",
  name: "benchHub",
  location: "centraluseuap",
  sku: { name: "S1", tier: "Standard", capacity: 1 },
});

/** Fetch that answers locally without touching the network. */
const localFetch: FetchLike = async () =>
  new Response(HUB_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: localFetch, maxRetries: 0, accessToken: "bench-token" });
const tools: readonly McpTool[] = createMcpTools(client);

function tool(name: string): McpTool {
  const found = tools.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`missing MCP tool ${name}`);
  }
  return found;
}

const getTool = tool("iot_hub_resource_get");
const listTool = tool("iot_hub_resource_list_by_subscription");
const getInput = { ...HUB_PARAMS };
const listInput = { subscriptionId: HUB_PARAMS.subscriptionId };

/** One unit of work: SDK dispatch plus MCP schema validation. */
async function iteration(index: number): Promise<void> {
  const url = client.buildUrl(`/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/x`, HUB_PARAMS, {
    "api-version": "2019-07-01-preview",
    index,
  });
  if (!url.pathname.includes("benchGroup")) {
    throw new Error("bench URL did not resolve");
  }
  const hub = await client.iotHubResourceGet(HUB_PARAMS);
  if (hub.name !== "benchHub") {
    throw new Error("bench dispatch returned an unexpected payload");
  }
  const parsed = getTool.inputSchema.safeParse(getInput);
  if (!parsed.success) {
    throw new Error("bench MCP schema rejected valid input");
  }
  if (listTool.inputSchema.safeParse(listInput).success !== true) {
    throw new Error("bench MCP list schema rejected valid input");
  }
}

async function run(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await iteration(index);
  }
}

await run(WARMUP);
const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 1)) * 1_000);

console.log(`bench: ${ITERATIONS} iterations in ${elapsedMs.toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
