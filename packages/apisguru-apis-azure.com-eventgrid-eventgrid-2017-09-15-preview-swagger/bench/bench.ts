/**
 * Deterministic micro-benchmark of real SDK and MCP dispatch paths.
 *
 * Every iteration performs a full client request cycle (URL building, header
 * assembly, fetch, body parsing) against an in-memory transport, and half of
 * the iterations also dispatch an MCP tool through its Zod schema and handler.
 * The last line is machine readable: {"opsPerSec": N, "iterations": M}.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;
const TOPIC_BODY = JSON.stringify({
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.EventGrid/topics/topic1",
  name: "topic1",
  type: "Microsoft.EventGrid/topics",
  location: "westus2",
  properties: { provisioningState: "Succeeded" },
});

const transport: FetchLike = async () =>
  new Response(TOPIC_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: transport, accessToken: "bench-token", maxRetries: 0 });
const tools = createMcpTools(client);
const tool = tools.find((entry) => entry.name === "topics_get");
if (!tool) {
  throw new Error("topics_get tool missing");
}
const TOOL_INPUT = { subscriptionId: "sub", resourceGroupName: "rg", topicName: "topic1" };
const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg", topicName: "topic1" };

async function run(): Promise<void> {
  for (let index = 0; index < 2_000; index += 1) {
    await client.topicsGet(PARAMS);
    await tool.handler(TOOL_INPUT);
  }

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    const topic = await client.topicsGet(PARAMS);
    if (topic.name !== "topic1") {
      throw new Error("unexpected SDK payload");
    }
    if (index % 2 === 0) {
      const result = await tool.handler(TOOL_INPUT);
      if (result.isError === true) {
        throw new Error("unexpected MCP tool error");
      }
    }
  }
  const elapsedMs = performance.now() - started;
  const iterations = ITERATIONS;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
