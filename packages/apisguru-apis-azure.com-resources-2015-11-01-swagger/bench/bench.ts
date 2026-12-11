/**
 * Deterministic micro-benchmark for real SDK and MCP dispatch.
 *
 * Every iteration issues one typed SDK request and one semantic MCP tool call
 * through the same client, with a mock transport so the measured cost is the
 * SDK/MCP dispatch path itself. Prints JSON metrics on the last line.
 */
import { ResourcesClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;
const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-bench";
const BODY = JSON.stringify({ nextLink: "next", value: [{ location: "westus", name: RESOURCE_GROUP }] });

const fetchImpl: FetchLike = (): Promise<Response> =>
  Promise.resolve(
    new Response(BODY, {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  );

async function main(): Promise<void> {
  const client = new ResourcesClient({ fetch: fetchImpl, maxRetries: 0 });
  const tools = createMcpTools(client);
  const tagTool = tools.find((tool) => tool.name === "tags_list");
  if (!tagTool) {
    throw new Error("tags_list tool is missing from the MCP catalogue");
  }

  for (let warmup = 0; warmup < 200; warmup += 1) {
    await client.listResourceGroups(SUBSCRIPTION);
    await tagTool.handler({ subscriptionId: SUBSCRIPTION });
  }

  const dispatches = ITERATIONS * 2;
  const startedAt = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.listResourceGroups(SUBSCRIPTION);
    await tagTool.handler({ subscriptionId: SUBSCRIPTION });
  }
  const elapsedMs = performance.now() - startedAt;
  const opsPerSec = Math.round((dispatches * 1000) / Math.max(elapsedMs, 0.001));
  console.log(JSON.stringify({ opsPerSec, iterations: dispatches }));
}

await main();
