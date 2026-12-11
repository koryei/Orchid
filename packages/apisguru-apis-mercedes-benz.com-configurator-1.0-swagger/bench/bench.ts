/**
 * Deterministic micro-benchmark of the real SDK/MCP dispatch path.
 *
 * Each measured iteration performs two real dispatches through in-memory
 * fetch: one SDK call (`invoke` -> route table lookup, path interpolation,
 * URL building, request/response decoding) and one MCP tool call (strict Zod
 * schema parse plus handler wired to the same client). The final line is
 * machine readable: `{"opsPerSec": N, "iterations": M}` where `iterations`
 * is the number of dispatches actually executed (2 x ITERATIONS).
 */
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import type { FetchLike } from "../src/types";

const ITERATIONS = 10_000;
const WARMUP = 200;
const BASE_URL = "https://api.mercedes-benz.com/configurator_tryout/v1";

const payload = JSON.stringify({ marketId: "de_DE", configurationId: "E-AB5" });

const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ baseUrl: BASE_URL, fetch: fetchImpl, maxRetries: 0 });
const mcpServer = createMcpServer(client);

const pathParams = {
  marketId: "de_DE",
  modelId: "176042_002",
  configurationId: "E-AB5",
};

const toolInput = { marketId: "de_DE" };

async function dispatchPair(): Promise<void> {
  await client.invoke("modelConfigurationGet", pathParams);
  await mcpServer.callTool("market_get", toolInput);
}

async function run(): Promise<void> {
  for (let i = 0; i < WARMUP; i += 1) {
    await dispatchPair();
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatchPair();
  }
  const elapsedMs = performance.now() - started;
  const dispatches = ITERATIONS * 2;
  const opsPerSec = Math.round((dispatches / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: dispatches }));
}

await run();
