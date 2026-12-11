/**
 * Deterministic micro-benchmark for the ConfigCat SDK/MCP dispatch path.
 *
 * Every iteration performs a real SDK request (URL build, header assembly,
 * credential resolution, fetch, body parsing) plus an MCP tool dispatch
 * against an in-process mock transport. The last line is machine readable:
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { ConfigCatClient } from "../src/client";
import { MCP_TOOLS_BY_NAME } from "../src/mcp";

const ITERATIONS = 12_000;
const WARMUP = 1_000;

const payload = JSON.stringify({ productId: "p-1", name: "Bench Product", settings: [1, 2, 3] });

const mockFetch = (async (): Promise<Response> =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } })) as unknown as typeof globalThis.fetch;

const client = new ConfigCatClient({
  baseUrl: "https://api.configcat.com",
  username: "bench-user",
  password: "bench-secret",
  fetch: mockFetch,
  maxRetries: 0,
});

const tool = MCP_TOOLS_BY_NAME.get("get_product");
if (!tool) throw new Error("bench requires the get_product MCP tool");

async function dispatch(): Promise<void> {
  await client.getProduct("p-1");
  await tool.handler({ productId: "p-1" }, client);
}

async function runIterations(count: number): Promise<void> {
  for (let i = 0; i < count; i++) await dispatch();
}

async function main(): Promise<void> {
  await runIterations(WARMUP);
  const started = performance.now();
  await runIterations(ITERATIONS);
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS * 1000) / Math.max(elapsedMs, 0.001));
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
