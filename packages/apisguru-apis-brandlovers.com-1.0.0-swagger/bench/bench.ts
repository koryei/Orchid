import { BrandLoversClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

/**
 * Deterministic dispatch benchmark.
 *
 * Measures the full SDK + MCP dispatch path (route lookup, URL building,
 * header hardening, retry loop and JSON parsing) against an in-memory fetch,
 * then prints `{"opsPerSec": N, "iterations": M}` as its last line.
 */

const ITERATIONS = 10_000;
const SLOWEST_MS = 10_000;

const fastFetch: FetchLike = async () =>
  new Response(JSON.stringify({ orders: [], metadata: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const fastStatusFetch: FetchLike = async () => new Response(null, { status: 204 });

async function run(): Promise<{ opsPerSec: number; iterations: number }> {
  const client = new BrandLoversClient({ fetch: fastFetch, authorization: "bench-token", maxRetries: 0 });
  const writeClient = new BrandLoversClient({ fetch: fastStatusFetch, maxRetries: 0 });
  const server = createMcpServer(client);
  const readEndpoints = SDK_ENDPOINTS.filter((endpoint) => endpoint.method === "GET");
  const started = performance.now();
  let iterations = 0;
  while (iterations < ITERATIONS) {
    const endpoint = readEndpoints[iterations % readEndpoints.length];
    if (!endpoint) {
      throw new Error("empty route table");
    }
    const operation = client.op(endpoint.operationId);
    const pathParams: Record<string, string> = {};
    for (const key of operation.pathParams) {
      pathParams[key] = "bench-id";
    }
    await operation.call(pathParams, { limit: 10 });
    await writeClient.op("updateTicketStatus").call({ ticketId: "T-1" }, { status: "CLOSED" });
    await server.callTool("list_orders", { limit: 5 });
    iterations += 1;
  }
  const elapsed = Math.max(performance.now() - started, 0.001);
  if (elapsed > SLOWEST_MS) {
    throw new Error(`benchmark too slow: ${Math.round(elapsed)}ms`);
  }
  return { opsPerSec: Math.round((iterations / elapsed) * 1000), iterations };
}

const result = await run();
console.log(JSON.stringify({ sdk: "apisguru-apis-brandlovers.com-1.0.0-swagger", iterations: result.iterations }));
console.log(JSON.stringify({ opsPerSec: result.opsPerSec, iterations: result.iterations }));
