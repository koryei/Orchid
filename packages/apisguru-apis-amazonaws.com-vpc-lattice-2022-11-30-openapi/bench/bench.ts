/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Every iteration performs one real SDK dispatch (URL building, path filling,
 * query serialisation and response parsing against an in-process fetch stub)
 * and one real MCP dispatch (Zod validation plus handler execution), so the
 * reported ops/sec reflects the actual code paths rather than a no-op loop.
 */
import { SDK_ENDPOINTS, VpcLatticeClient } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 10_000;
const SERVICE_ID = "svc-0123456789abcdef0";
const LISTENER_ID = "listener-0123456789abcdef0";

const responseBody = new TextEncoder().encode(JSON.stringify({ items: [], nextToken: null }));

let dispatches = 0;

const stubFetch = (async (input: string | URL | Request): Promise<Response> => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  if (!url.startsWith("https://vpc-lattice.us-east-1.amazonaws.com/")) {
    throw new Error("benchmark dispatch escaped the service origin");
  }
  dispatches += 1;
  return new Response(responseBody, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof globalThis.fetch;

if (SDK_ENDPOINTS.length === 0) {
  throw new Error("SDK endpoint table is empty");
}

const client = new VpcLatticeClient({ fetch: stubFetch, maxRetries: 0 });

async function run(iterations: number): Promise<number> {
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await client.listRules(SERVICE_ID, LISTENER_ID, { maxResults: 10, nextToken: "cursor" });
    await callTool("ListServices", { maxResults: 10 }, client);
  }
  return performance.now() - started;
}

await run(500);
const elapsedMs = await run(ITERATIONS);
const opsPerSec = Math.round((ITERATIONS * 2 * 1000) / Math.max(elapsedMs, 0.001));

if (dispatches < ITERATIONS) {
  throw new Error(`benchmark performed ${dispatches} dispatches, expected at least ${ITERATIONS}`);
}

if (!Number.isFinite(opsPerSec) || opsPerSec <= 0) {
  throw new Error("benchmark produced no measurable throughput");
}

process.stdout.write(`${JSON.stringify({ opsPerSec, iterations: ITERATIONS })}\n`);
