/**
 * Deterministic micro-benchmark of SDK and MCP dispatch.
 *
 * Every iteration performs one SDK request against an in-process fetch stub
 * and one MCP tool call, so the measured work is real dispatch, URL building,
 * header assembly, body parsing and Zod validation. The last line printed is
 * `{"opsPerSec": N, "iterations": M}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20000;

const stubFetch: FetchLike = async () =>
  new Response(JSON.stringify([{ panelistId: 1, name: "Ada" }]), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: stubFetch, accessToken: "bench-token", baseUrl: "https://bench.local/G2W/rest" });
const mcp = createMcpServer(client);

async function run(): Promise<void> {
  for (let i = 0; i < ITERATIONS; i += 1) {
    const organizerKey = (i % 997) + 1;
    await client.getPanelists({ organizerKey, webinarKey: organizerKey + 1 });
    await mcp.callTool("list_panelists", { organizerKey, webinarKey: organizerKey + 1 });
  }
}

const started = performance.now();
await run();
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
