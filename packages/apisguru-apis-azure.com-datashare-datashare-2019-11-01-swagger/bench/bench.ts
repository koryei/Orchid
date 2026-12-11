/**
 * Deterministic micro-benchmark of real SDK and MCP dispatch.
 *
 * Every iteration resolves an operation, expands its path template, builds the
 * URL, dispatches it through the table-driven method, and runs one MCP tool
 * schema validation. Nothing is cached, so the number is honest dispatch work.
 *
 * Prints one JSON line: {"opsPerSec": N, "iterations": M}
 */
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

/** Iterations below this would not be a meaningful measurement. */
const MIN_ITERATIONS = 10_000;

const ITERATIONS = Number(process.env["ORCHID_BENCH_ITERATIONS"] ?? MIN_ITERATIONS);

const PATH_VALUES: Readonly<Record<string, string>> = {
  subscriptionId: "433a8dfd-e5d5-4e77-ad86-90acdc75eb1a",
  resourceGroupName: "SampleResourceGroup",
  accountName: "Account1",
  shareName: "Share1",
  shareSubscriptionName: "ShareSubscription1",
  dataSetName: "DataSet1",
  dataSetMappingName: "DataSetMapping1",
  triggerName: "Trigger1",
  invitationName: "Invitation1",
  synchronizationSettingName: "SynchronizationSetting1",
  providerShareSubscriptionId: "ProviderShareSubscription1",
  location: "eastus",
  invitationId: "InvitationId1",
};

/** Path values for every `{placeholder}` of a template. */
function pathFor(template: string): Record<string, string> {
  const path: Record<string, string> = {};
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    path[name] = PATH_VALUES[name] ?? "value";
  }
  return path;
}

const okFetch = async (): Promise<Response> =>
  new Response(JSON.stringify({ value: [], name: "bench" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: okFetch, accessToken: "bench-token", maxRetries: 0 });
const endpoints = SDK_ENDPOINTS;
const tools = MCP_TOOLS;

async function dispatch(index: number): Promise<void> {
  const endpoint = endpoints[index % endpoints.length];
  if (endpoint === undefined) {
    return;
  }
  const path = pathFor(endpoint.path);
  const url = client.buildUrl(endpoint.path.replace(/\{[^}]+\}/g, (token) => path[token.slice(1, -1)] ?? "value"), {
    "api-version": "2019-11-01",
  });
  if (url.origin !== client.baseUrl) {
    throw new Error("benchmark produced a foreign origin");
  }
  const tool = tools[index % tools.length];
  if (tool !== undefined) {
    tool.inputSchema.safeParse({ ...path, apiVersion: "2019-11-01" });
  }
  await client.invoke(endpoint.operationId, { path });
}

async function main(): Promise<void> {
  for (let index = 0; index < 200; index += 1) {
    await dispatch(index);
  }
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
