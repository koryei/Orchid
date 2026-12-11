/**
 * Deterministic micro-benchmark for the SDK/MCP dispatch path.
 *
 * Every iteration performs a real SDK request against an in-process mock fetch
 * (URL building, guards, header assembly, token resolution, JSON parsing) and a
 * real MCP tool dispatch (Zod validation + handler execution).
 *
 * Run with `bun bench/bench.ts`. The last line is JSON:
 * {"opsPerSec": N, "iterations": M}
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 200;

const PAYLOAD = JSON.stringify({ value: [{ location: "West US", name: "g" }] });

const fetchImpl: FetchLike = async () => new Response(PAYLOAD, { status: 200 });

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);
const params = { subscriptionId: "sub", resourceGroupName: "rg", galleryName: "g" };

async function warmup(): Promise<void> {
  for (let index = 0; index < WARMUP; index += 1) {
    await client.galleriesList({ subscriptionId: "sub" });
    await server.callTool("galleries_get", params);
  }
}

async function run(): Promise<number> {
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await client.galleriesList({ subscriptionId: "sub" });
    await server.callTool("galleries_get", params);
  }
  return performance.now() - started;
}

await warmup();
const elapsedMs = await run();
const ops = (ITERATIONS * 2) / (elapsedMs / 1000);
console.log(JSON.stringify({ opsPerSec: Math.round(ops), iterations: ITERATIONS * 2 }));
