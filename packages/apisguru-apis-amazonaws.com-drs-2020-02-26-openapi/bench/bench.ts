/**
 * Deterministic micro-benchmark for real SDK and MCP dispatch.
 *
 * Every iteration performs one SDK client dispatch (URL building, header
 * merging, request/response round-trip against an in-memory fetch) and one MCP
 * tool dispatch (Zod validation plus handler execution). The last line printed
 * is the machine readable result.
 */
import { DrsClient } from "../src/client";
import { callTool } from "../src/mcp";

const SOURCE_SERVER_ID = "s-1234567890abcdef0";
const ITERATIONS = 10_000;
const WARMUP = 500;

const payload = new TextEncoder().encode(JSON.stringify({ sourceServerID: SOURCE_SERVER_ID }));

const fetchImpl = (async (): Promise<Response> =>
  new Response(payload, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

const client = new DrsClient({ fetch: fetchImpl, maxRetries: 0 });

async function dispatch(): Promise<void> {
  await client.getLaunchConfiguration({ sourceServerID: SOURCE_SERVER_ID });
  await callTool("GetLaunchConfiguration", { sourceServerID: SOURCE_SERVER_ID }, client);
}

for (let i = 0; i < WARMUP; i += 1) {
  await dispatch();
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await dispatch();
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
