/**
 * Deterministic micro-benchmark for the Storage Sync SDK and MCP dispatch.
 *
 * Every iteration performs a real dispatch: either an SDK request through
 * `OrchidClient.request` for one of the 35 OpenAPI endpoints, or an MCP tool
 * handler invocation with schema validation. The transport is an in-process
 * fetch stub, so the numbers measure SDK/MCP overhead rather than network time.
 *
 * Prints `{"opsPerSec": N, "iterations": M}` as the last line.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 500;

const stubFetch: FetchLike = async () =>
  new Response(JSON.stringify({ value: [{ name: "bench" }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

const client = new OrchidClient({ fetch: stubFetch, baseUrl: "https://management.azure.com" });
const tools = createMcpTools(client);

function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "param");
}

async function dispatchSdk(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index];
  if (!endpoint) {
    return;
  }
  const params = pathParamNames(endpoint.path).map((name) => `${name}-value`);
  await client.request(endpoint.method, endpoint.path, params);
}

async function dispatchMcp(index: number): Promise<void> {
  const tool = tools[index];
  if (!tool) {
    return;
  }
  const input: Record<string, string> = {};
  for (const name of pathParamNames(tool.path)) {
    input[name] = `${name}-value`;
  }
  await tool.handler(input);
}

async function run(count: number, offset: number): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    const index = offset + i;
    await dispatchSdk(index);
    await dispatchMcp(index);
  }
}

async function main(): Promise<void> {
  await run(WARMUP, 0);

  let dispatched = 0;
  const started = performance.now();
  while (dispatched < ITERATIONS) {
    const batch = Math.min(SDK_ENDPOINTS.length, ITERATIONS - dispatched);
    await run(batch, dispatched);
    dispatched += batch;
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((dispatched / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: dispatched }));
}

await main();
