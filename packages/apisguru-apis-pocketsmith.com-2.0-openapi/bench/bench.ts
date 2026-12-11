/**
 * Deterministic micro-benchmark for SDK and MCP dispatch.
 *
 * Runs at least 10000 real dispatches through the SDK request function and the
 * MCP tool registry against an in-process fetch stub, then prints
 * `{"opsPerSec": number, "iterations": number}` as its last line.
 */
import { PocketSmithClient, SDK_ENDPOINTS } from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";
import type { FetchLike } from "../src/types.js";

const ITERATIONS = 10_000;

const stub: FetchLike = async () => new Response(JSON.stringify({ id: 1, title: "Bench" }), { status: 200 });

async function runSdk(client: PocketSmithClient, count: number): Promise<void> {
  for (let i = 0; i < count; i++) {
    await client.getAccount((i % 100) + 1);
  }
}

async function runMcp(count: number): Promise<void> {
  const context = createToolContext({ baseUrl: "https://bench.test/v2", fetch: stub });
  const tool = MCP_TOOLS[0];
  if (!tool) throw new Error("MCP tool registry is empty");
  for (let i = 0; i < count; i++) {
    await callTool(tool.name, { id: (i % 100) + 1 }, context);
  }
}

async function main(): Promise<void> {
  const client = new PocketSmithClient({ baseUrl: "https://bench.test/v2", fetch: stub });
  await runSdk(client, 100);
  await runMcp(100);

  const half = Math.floor(ITERATIONS / 2);
  const started = performance.now();
  await runSdk(client, half);
  await runMcp(ITERATIONS - half);
  const elapsedMs = performance.now() - started;
  const iterations = half + (ITERATIONS - half);
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);
  console.log(
    `bench: ${iterations} dispatches over ${SDK_ENDPOINTS.length} SDK endpoints in ${elapsedMs.toFixed(1)} ms`
  );
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
