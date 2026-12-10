/**
 * Deterministic micro-benchmark for the Adafruit IO SDK and MCP dispatch.
 *
 * Runs `ITERATIONS` real client requests against an in-memory Web Standards
 * `fetch` double (no network) plus the same number of MCP tool dispatches, then
 * prints `{"opsPerSec": number, "iterations": number}` as the last line.
 */
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;

const PAYLOAD = JSON.stringify([{ id: "1", key: "temp", value: "65.5" }]);

const fetchDouble = async (): Promise<Response> =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

async function runSdkIterations(client: OrchidClient, count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await client.allFeeds({ username: `user${i % 8}` });
  }
}

async function runMcpIterations(
  server: ReturnType<typeof createMcpServer>,
  count: number
): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await server.callTool("all_feeds", { username: `user${i % 8}` });
  }
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchDouble, maxRetries: 0 });
  const server = createMcpServer(client);

  await runSdkIterations(client, 100);
  await runMcpIterations(server, 100);

  const iterations = ITERATIONS * 2;
  const started = performance.now();
  await runSdkIterations(client, ITERATIONS);
  await runMcpIterations(server, ITERATIONS);
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
