/**
 * Deterministic micro-benchmark for the Google My Business SDK/MCP dispatcher.
 *
 * Runs a fixed number of real dispatch iterations through the SDK request
 * pipeline (path expansion, URL building, header assembly, retry loop, body
 * parsing) against an in-process transport, then prints the measured
 * throughput as a single JSON line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const payload = JSON.stringify({
  accounts: [{ name: "accounts/1", accountName: "Acme" }],
  nextPageToken: "cursor",
});

const transport: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: transport, accessToken: "bench-token", apiKey: "bench-key" });
const server = createMcpServer(client);

async function runSdk(index: number): Promise<void> {
  await client.mybusinessAccountsLocationsReviewsList({
    parent: `accounts/1/locations/${index % 97}`,
    pageSize: 50,
    pageToken: "cursor",
  });
}

async function runMcp(index: number): Promise<void> {
  const result = await server.callTool("mybusiness_chains_get", { name: `chains/${index % 89}` });
  if (result.isError !== undefined) {
    throw new Error("bench MCP dispatch failed");
  }
}

async function main(): Promise<void> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    if (i % 2 === 0) {
      await runSdk(i);
    } else {
      await runMcp(i);
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
