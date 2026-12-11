/**
 * Deterministic micro-benchmark for SDK request dispatch and MCP tool dispatch.
 *
 * Every iteration performs a full in-process round-trip: URL construction, form
 * encoding, header assembly, mock transport, JSON parsing and (for the MCP
 * half) strict Zod validation. The last stdout line is the machine-readable
 * metric `{"opsPerSec": number, "iterations": number}`.
 */
import { NetLicensingClient, createMcpServer, type FetchLike } from "../src/index";

const ENVELOPE = JSON.stringify({ items: { item: [{ type: "Product", number: "P1" }] } });
const ITERATIONS = 10_000;
const WARMUP = 200;

const fetchImpl: FetchLike = async () =>
  new Response(ENVELOPE, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new NetLicensingClient({
  baseUrl: "http://127.0.0.1:1/core/v2/rest",
  username: "bench",
  password: "bench",
  fetch: fetchImpl,
  maxRetries: 0,
  timeoutMs: 5_000,
});
const mcp = createMcpServer(client);

async function sdkDispatch(): Promise<void> {
  await client.listProducts();
  await client.getProduct("P-1");
  await client.createProduct({ active: true, name: "Bench", version: "1.0" });
  await client.deleteProduct("P-1", true);
}

async function mcpDispatch(): Promise<void> {
  await mcp.callTool("list_products", {});
  await mcp.callTool("get_product", { productNumber: "P-1" });
  await mcp.callTool("create_product", { active: true, name: "Bench", version: "1.0" });
  await mcp.callTool("delete_product", { productNumber: "P-1", forceCascade: true });
}

async function runHalf(dispatch: () => Promise<void>, iterations: number): Promise<void> {
  for (let index = 0; index < iterations; index += 1) {
    await dispatch();
  }
}

async function main(): Promise<void> {
  await runHalf(sdkDispatch, WARMUP);
  await runHalf(mcpDispatch, WARMUP);

  // Half of the iterations go through the SDK client, half through MCP tools,
  // so `iterations` counts real dispatches of both layers.
  const perHalf = ITERATIONS / 2;
  const started = performance.now();
  await runHalf(sdkDispatch, perHalf);
  await runHalf(mcpDispatch, perHalf);
  const elapsedMs = performance.now() - started;

  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(`sdk+mcp dispatch: ${ITERATIONS} iterations in ${elapsedMs.toFixed(1)}ms`);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
