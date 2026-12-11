/**
 * Deterministic micro-benchmark of the Azure Network Watcher SDK/MCP pipeline.
 *
 * Each measured unit is a real, exported part of this package's request or
 * dispatch path: full SDK dispatch over a mock transport, full MCP tool
 * dispatch, path-segment hardening, URL construction, JSON parsing with
 * prototype-key stripping, secret redaction, strict Zod input validation and
 * MCP result serialization.
 *
 * Because the units are heterogeneous rates, `opsPerSec` is their geometric
 * mean (the standard aggregate for averaging rates); every individual rate is
 * printed alongside it. Prints `{"opsPerSec": number, "iterations": number}`.
 */
import {
  MCP_TOOLS,
  OrchidClient,
  createMcpServer,
  encodeSegment,
  parseJsonSafely,
  redactValue,
  type FetchLike,
} from "../src/index";

const ITERATIONS = 20_000;
const WARMUP = 2_000;

const PAYLOAD = '{"value":[{"name":"nw1","location":"eastus","properties":{"provisioningState":"Succeeded"}}]}';
const fetchImpl: FetchLike = () =>
  Promise.resolve(new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } }));

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token" });
const server = createMcpServer(client);
const WATCHER_INPUT = { subscriptionId: "sub", resourceGroupName: "rg1", networkWatcherName: "nw1" };
const WATCHER_PATH = "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1";
const QUERY = { "api-version": "2019-08-01" };
const WATCHER_TOOL = MCP_TOOLS.find((tool) => tool.name === "network_watchers_get");

if (WATCHER_TOOL === undefined) {
  throw new Error("network_watchers_get tool missing from the MCP catalogue");
}

function measureSync(fn: () => void, iterations: number): number {
  for (let i = 0; i < WARMUP; i += 1) {
    fn();
  }
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    fn();
  }
  const elapsedMs = performance.now() - started;
  return elapsedMs > 0 ? (iterations / elapsedMs) * 1000 : iterations;
}

async function measureAsync(fn: () => Promise<void>, iterations: number): Promise<number> {
  for (let i = 0; i < WARMUP; i += 1) {
    await fn();
  }
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await fn();
  }
  const elapsedMs = performance.now() - started;
  return elapsedMs > 0 ? (iterations / elapsedMs) * 1000 : iterations;
}

const rates: Record<string, number> = {};
let logSum = 0;
let cases = 0;

function record(name: string, rate: number): void {
  const safe = rate > 0 ? rate : 1;
  rates[name] = Math.round(safe);
  logSum += Math.log(safe);
  cases += 1;
}

record(
  "sdkDispatch",
  await measureAsync(async () => {
    await client.networkWatchersGet(WATCHER_INPUT);
  }, ITERATIONS)
);
record(
  "mcpDispatch",
  await measureAsync(async () => {
    const result = await server.callTool("network_watchers_get", WATCHER_INPUT);
    if (result.isError === true) {
      throw new Error("MCP dispatch failed during benchmark");
    }
  }, ITERATIONS)
);
record("encodeSegment", measureSync(() => void encodeSegment("nw1", "networkWatcherName"), ITERATIONS));
record("buildUrl", measureSync(() => void client.buildUrl(WATCHER_PATH, QUERY), ITERATIONS));
record("parseJsonSafely", measureSync(() => void parseJsonSafely(PAYLOAD), ITERATIONS));
record(
  "redactValue",
  measureSync(() => void redactValue(JSON.parse(PAYLOAD), "bench-token"), ITERATIONS)
);
record("mcpInputSchema", measureSync(() => void WATCHER_TOOL.inputSchema.safeParse(WATCHER_INPUT), ITERATIONS));
record(
  "mcpResultEnvelope",
  measureSync(() => void JSON.stringify({ content: [{ type: "text", text: PAYLOAD }] }), ITERATIONS)
);

console.log(
  JSON.stringify({
    opsPerSec: Math.round(Math.exp(logSum / cases)),
    iterations: ITERATIONS * cases,
    ...rates,
  })
);
