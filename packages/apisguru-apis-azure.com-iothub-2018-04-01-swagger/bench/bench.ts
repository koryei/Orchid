/**
 * Deterministic micro-benchmark of the SDK/MCP dispatch path: 10,000 real
 * `OrchidClient.call` + MCP `handler` dispatches against an in-process fetch
 * stub, timed with `performance.now()` and printed as JSON on the last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const PATH = { subscriptionId: "sub-1", resourceGroupName: "rg", resourceName: "hub" };
const PAYLOAD = JSON.stringify({ name: "hub", properties: { state: "Active" } });

const fetchStub: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchStub, maxRetries: 0 });
  const server = createMcpServer(client);

  // Warm-up keeps the measured loop free of first-call JIT cost.
  for (let index = 0; index < 200; index += 1) {
    await client.call("IotHubResource_Get", { path: PATH });
    await server.callTool("iot_hub_resource_get", PATH);
  }

  let iterations = 0;
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await client.call("IotHubResource_Get", { path: PATH });
    iterations += 1;
    const result = await server.callTool("iot_hub_resource_get", PATH);
    if (result.isError === true) {
      throw new Error("MCP dispatch failed during the benchmark");
    }
    iterations += 1;
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations * 1000) / Math.max(elapsedMs, 0.001));
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
