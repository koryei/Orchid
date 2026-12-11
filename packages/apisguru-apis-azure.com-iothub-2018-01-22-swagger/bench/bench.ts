/**
 * Deterministic micro-benchmark for the IoT Hub SDK dispatch path.
 *
 * Runs the real client against an in-process fetch that answers from memory,
 * so the number measured is SDK dispatch cost (URL building, header assembly,
 * JSON parsing, retry bookkeeping) rather than network latency.
 */
import { IotHubClient } from "../src/client.js";
import { MCP_TOOLS } from "../src/mcp.js";

const HUB = { subscriptionId: "sub-1", resourceGroupName: "rg-1", resourceName: "hub-1" };
const ITERATIONS = 10_000;
const PAYLOAD = JSON.stringify({
  id: "hub-1",
  location: "centraluseuap",
  name: "hub-1",
  sku: { capacity: 1, name: "S1", tier: "Standard" },
});

const memoryFetch = async (): Promise<Response> =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new IotHubClient({
  baseUrl: "https://management.azure.com",
  fetch: memoryFetch as typeof globalThis.fetch,
  maxRetries: 0,
});

const tool = MCP_TOOLS.find((entry) => entry.operationId === "IotHubResource_Get");

async function run(): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    const hub = await client.getHub(HUB);
    if (hub?.name !== "hub-1") {
      throw new Error("benchmark dispatch returned an unexpected payload");
    }
    if (i % 10 === 0 && tool) {
      const parsed = tool.inputSchema.safeParse(HUB);
      if (!parsed.success) {
        throw new Error("benchmark MCP schema rejected a valid input");
      }
      await tool.handler(parsed.data);
    }
  }
  const elapsedMs = performance.now() - started;
  return (ITERATIONS / elapsedMs) * 1000;
}

const opsPerSec = await run();
console.log(JSON.stringify({ opsPerSec: Math.round(opsPerSec), iterations: ITERATIONS }));
