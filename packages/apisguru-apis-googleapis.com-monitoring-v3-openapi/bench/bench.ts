/**
 * Deterministic micro-benchmark for the Cloud Monitoring v3 SDK and MCP dispatch.
 *
 * Runs a fixed number of real SDK + MCP dispatch iterations against an
 * in-memory mock HTTP transport and prints `{"opsPerSec": N, "iterations": M}`
 * as the last line of stdout.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const DISPATCHES_PER_ITERATION = 2;
const PAYLOAD = JSON.stringify({ uptimeCheckIps: [{ region: "USA", ipAddress: "1.2.3.4" }] });
const IPS = "/v3/uptimeCheckIps";

interface UptimeIps {
  uptimeCheckIps?: { ipAddress?: string }[];
}

const mockFetch: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

async function run(): Promise<void> {
  const client = new OrchidClient({ fetch: mockFetch });
  const server = createMcpServer(client);

  for (let warmup = 0; warmup < 100; warmup += 1) {
    await client.call<UptimeIps>("GET", IPS, { pageSize: 5 });
    await server.callTool("uptime_check_ips_list", { pageSize: 5 });
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const response = await client.call<UptimeIps>("GET", IPS, { pageSize: 5, pageToken: `tok-${i % 7}` });
    if (response.uptimeCheckIps?.[0]?.ipAddress !== "1.2.3.4") {
      throw new Error("unexpected SDK payload");
    }
    const toolResult = await server.callTool("uptime_check_ips_list", { pageSize: 5 });
    if (toolResult.isError === true) {
      throw new Error("unexpected MCP tool error");
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS * DISPATCHES_PER_ITERATION * 1000) / Math.max(elapsedMs, 0.001));

  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
