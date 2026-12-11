/**
 * Deterministic micro-benchmark of the SDK/MCP dispatch hot path.
 *
 * Every iteration performs a real dispatch: URL rendering, payload
 * sanitisation, header construction and JSON/MCP framing over a mocked
 * transport, so the number reflects actual SDK work and not a no-op loop.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const respond: FetchLike = async () => new Response(JSON.stringify({ ride: { id: 1 } }), { status: 200 });

const client = new OrchidClient({ fetch: respond, baseUrl: "https://bench.ecota.co/v2", maxRetries: 0 });
const server = createMcpServer(client);

async function run(): Promise<{ opsPerSec: number; iterations: number }> {
  // Warm-up keeps first-call compilation out of the measured window.
  for (let i = 0; i < 50; i += 1) {
    await client.reserveRide(1, { booking_user_id: 1 });
    await server.callTool("get_ride", { id: 1 });
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.reserveRide(i + 1, { booking_user_id: i + 1, payment: { amount: i } });
    await server.callTool("get_ride", { id: i + 1 });
  }
  const elapsedMs = performance.now() - started;
  const ops = ITERATIONS * 2;
  return {
    opsPerSec: Math.round((ops / elapsedMs) * 1000),
    iterations: ops,
  };
}

const metrics = await run();
console.log(`dispatched ${metrics.iterations} SDK/MCP calls`);
console.log(JSON.stringify(metrics));
