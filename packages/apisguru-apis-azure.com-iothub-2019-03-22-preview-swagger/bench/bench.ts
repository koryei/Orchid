/**
 * Deterministic micro-benchmark for the IoT Hub SDK client and MCP dispatch.
 *
 * Runs real in-memory HTTP round-trips (no network) and prints
 * `{"opsPerSec": number, "iterations": number}` as its final line.
 */
import { IotHubClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "benchGroup";
const HUB = "benchHub";

const PAYLOAD = JSON.stringify({
  location: "centraluseuap",
  name: HUB,
  sku: { name: "S1", tier: "Standard", capacity: 1 },
  properties: { hostName: `${HUB}.azure-devices.net`, state: "Active" },
});

const fetchImpl: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

async function run(): Promise<void> {
  const client = new IotHubClient({ fetch: fetchImpl });
  const server = createMcpServer(client);
  const input = { subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP, resourceName: HUB };
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    if (index % 2 === 0) {
      await client.getIotHub(SUBSCRIPTION, GROUP, HUB);
    } else {
      const result = await server.callTool("iothub_get", input);
      if (result.isError === true) {
        throw new Error("benchmark MCP dispatch failed");
      }
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
