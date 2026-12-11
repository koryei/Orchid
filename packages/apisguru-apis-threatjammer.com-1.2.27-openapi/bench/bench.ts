/**
 * Deterministic micro-benchmark of the SDK and MCP dispatch paths.
 *
 * Runs at least 10000 iterations per measured loop against an in-memory
 * fetch (no sockets, no timers) and prints one JSON line:
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;
const RESPONSE_BODY = JSON.stringify({ status: "ENABLED", region_id: "dublin", lists: [] });

const memoryFetch: FetchLike = async (): Promise<Response> =>
  new Response(RESPONSE_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

function measure(label: string, run: () => void): { label: string; opsPerSec: number; iterations: number } {
  for (let warmup = 0; warmup < 200; warmup += 1) {
    run();
  }
  const started = performance.now();
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
    run();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1_000);
  return { label, opsPerSec, iterations: ITERATIONS };
}

async function measureAsync(label: string, run: () => Promise<void>): Promise<{ label: string; opsPerSec: number; iterations: number }> {
  for (let warmup = 0; warmup < 200; warmup += 1) {
    await run();
  }
  const started = performance.now();
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
    await run();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1_000);
  return { label, opsPerSec, iterations: ITERATIONS };
}

const client = new OrchidClient({ fetch: memoryFetch, apiKey: "bench-key", maxRetries: 0 });
const server = createMcpServer(client);
const tools = createMcpTools(client);
const asnTool = tools.find((tool) => tool.name === "query_asn");
const asnSchema = asnTool?.inputSchema;
const firstRoute = SDK_ENDPOINTS[0]?.path ?? "/v1/token";
const tokenTool = tools.find((tool) => tool.name === "query_token_info");

async function main(): Promise<void> {
  const results = [
    measure("url-build", (): void => {
      client.buildUrl(firstRoute);
    }),
    await measureAsync("sdk-request", async (): Promise<void> => {
      await client.queryTokenInfo();
    }),
    await measureAsync("sdk-dispatch", async (): Promise<void> => {
      await client.call("GET /v1/token/activity", { query: { page: 1, page_size: 20 } });
    }),
    measure("mcp-schema", (): void => {
      asnSchema?.safeParse({ number: 15169 });
    }),
    await measureAsync("mcp-handler", async (): Promise<void> => {
      await tokenTool?.handler({});
    }),
    await measureAsync("mcp-server", async (): Promise<void> => {
      await server.callTool("query_token_info", {});
    }),
  ];
  const total = results.reduce((sum, entry) => sum + entry.opsPerSec, 0);
  const opsPerSec = Math.round(total / results.length);
  for (const entry of results) {
    console.error(`${entry.label}: ${entry.opsPerSec} ops/sec over ${entry.iterations} iterations`);
  }
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
