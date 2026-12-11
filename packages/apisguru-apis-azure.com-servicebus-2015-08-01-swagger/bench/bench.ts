/**
 * Deterministic dispatch benchmark: resolves every SDK endpoint URL and parses
 * a matching MCP tool input, then prints `{"opsPerSec": N, "iterations": M}` as
 * the last line of stdout.
 */
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const SUB_ID = "e2f361f0-3b27-4503-a9cc-21cfba380093";
const ITERATIONS = 20_000;
const WARMUP = 2_000;

const SAMPLES: Record<string, string> = {
  subscriptionId: SUB_ID,
  resourceGroupName: "Default-ServiceBus-WestUS",
  namespaceName: "sdk-Namespace7626",
  queueName: "sdk-Queues8544",
  topicName: "sdk-Topics1377",
  subscriptionName: "sdk-Subscriptions3374",
  authorizationRuleName: "sdk-Authrules7319",
};

const client = new OrchidClient({ subscriptionId: SUB_ID, accessToken: "bench-token" });

function entry<T>(list: readonly T[], index: number): T {
  const value = list[index % list.length];
  if (value === undefined) {
    throw new Error("empty endpoint table");
  }
  return value;
}

/** One dispatch: URL resolution for the endpoint plus MCP schema validation. */
function dispatch(index: number): boolean {
  const endpoint = entry(SDK_ENDPOINTS, index);
  const tool = entry(MCP_TOOLS, index);
  const url = client.buildUrl(endpoint.path, SAMPLES, { "api-version": "2015-08-01" });
  const parsed = tool.inputSchema.safeParse({ ...SAMPLES, apiVersion: "2015-08-01" });
  return url.pathname.length > 0 && parsed.success;
}

for (let i = 0; i < WARMUP; i += 1) {
  dispatch(i);
}

let accepted = 0;
const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  if (dispatch(i)) {
    accepted += 1;
  }
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

if (accepted !== ITERATIONS) {
  throw new Error(`dispatch rejected ${ITERATIONS - accepted} of ${ITERATIONS} iterations`);
}

console.log(`endpoints=${SDK_ENDPOINTS.length} tools=${MCP_TOOLS.length} elapsedMs=${elapsedMs.toFixed(2)}`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
