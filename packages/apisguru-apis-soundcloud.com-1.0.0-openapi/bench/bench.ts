/**
 * Deterministic micro-benchmark for the SoundCloud SDK + MCP dispatch.
 *
 * Every iteration performs one real SDK `getTrack` round trip and one real MCP
 * `get_track` tool dispatch against an in-process fetch stub, then prints the
 * measured throughput as JSON on the last line.
 */
import { performance } from "node:perf_hooks";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const PAYLOAD = JSON.stringify({ id: 1, kind: "track", title: "bench", duration: 180_000 });

const fetchStub: FetchLike = async () =>
  new Response(PAYLOAD, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchStub, token: "bench-token", maxRetries: 0 });
  const server = createMcpServer(client);

  await client.getTrack(1);
  await server.callTool("get_track", { track_id: 1 });

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const track = await client.getTrack((i % 100) + 1);
    if (track.title !== "bench") {
      throw new Error("unexpected track payload");
    }
    const result = await server.callTool("get_track", { track_id: (i % 100) + 1 });
    if (result.isError === true) {
      throw new Error("unexpected MCP tool error");
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
