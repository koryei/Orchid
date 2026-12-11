/**
 * Deterministic micro-benchmark for the Policy States SDK and MCP dispatch.
 *
 * Runs at least 10000 real dispatches (SDK URL building + MCP tool lookup and
 * Zod validation) and prints the metrics as JSON on the last line.
 */
import { OrchidClient } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;
const SUB = "00000000-0000-0000-0000-000000000000";
const RESOURCE_ID = `subscriptions/${SUB}/resourceGroups/rg1/providers/Microsoft.KeyVault/vaults/vault1`;

interface Metrics {
  opsPerSec: number;
  iterations: number;
}

function run(): Metrics {
  const client = new OrchidClient({ subscriptionId: SUB });
  const tools = createMcpTools(client);
  const subscriptionTool = tools.find((tool) => tool.name === "policy_states_list_query_results_for_subscription");
  const metadataTool = tools.find((tool) => tool.name === "policy_states_get_metadata");
  if (!subscriptionTool || !metadataTool) {
    throw new Error("bench requires the subscription query and metadata MCP tools");
  }
  const subscriptionInput = { policyStatesResource: "latest", top: 10, filter: "IsCompliant eq false" };
  const metadataInput = { scope: `subscriptions/${SUB}` };

  let checksum = 0;
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    const url = client.buildUrl(
      `/subscriptions/${SUB}/providers/Microsoft.PolicyInsights/policyStates/latest/queryResults`,
      { "$top": index % 100, "$filter": "IsCompliant eq false", "api-version": "2018-07-01-preview" }
    );
    checksum += url.searchParams.get("$top")?.length ?? 0;
    checksum += client.buildUrl(`/${RESOURCE_ID}/providers/Microsoft.PolicyInsights/policyStates/latest/summarize`).pathname
      .length;
    checksum += subscriptionTool.inputSchema.safeParse(subscriptionInput).success ? 1 : 0;
    checksum += metadataTool.inputSchema.safeParse(metadataInput).success ? 1 : 0;
  }
  const elapsedMs = performance.now() - started;
  if (checksum <= 0) {
    throw new Error("bench checksum must stay positive");
  }
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  return { opsPerSec, iterations: ITERATIONS };
}

const metrics = run();
console.log(JSON.stringify(metrics));
