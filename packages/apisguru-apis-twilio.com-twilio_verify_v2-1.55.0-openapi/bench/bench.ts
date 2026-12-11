import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

/**
 * Deterministic micro-benchmark for the SDK dispatcher and the MCP tool layer.
 *
 * Every iteration performs a real dispatch: the SDK call walks the route
 * table, fills the path, builds the URL, serialises the form body, parses the
 * response and returns it; the MCP iteration additionally validates a Zod
 * schema and runs the tool handler. The transport is a local in-memory stub so
 * the numbers measure this package's code rather than the kernel.
 */

const SERVICE_SID = `VA${"a".repeat(32)}`;
const ITERATIONS = 12_000;

const transport: FetchLike = async () =>
  new Response(JSON.stringify({ sid: SERVICE_SID, status: "verified" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: transport, accountSid: "AC123", authToken: "secret", maxRetries: 0 });
const mcpTool = createMcpTools(client).find((entry) => entry.name === "fetch_service");
if (!mcpTool) {
  throw new Error("fetch_service tool missing");
}

async function sdkDispatch(iterations: number): Promise<number> {
  const started = Bun.nanoseconds();
  for (let index = 0; index < iterations; index += 1) {
    const result = await client.fetchService({ Sid: SERVICE_SID });
    if (result.sid !== SERVICE_SID) {
      throw new Error("unexpected SDK response");
    }
  }
  return Bun.nanoseconds() - started;
}

async function mcpDispatch(iterations: number): Promise<number> {
  const started = Bun.nanoseconds();
  for (let index = 0; index < iterations; index += 1) {
    const result = await mcpTool.handler({ Sid: SERVICE_SID });
    if (result.isError) {
      throw new Error("unexpected MCP error result");
    }
  }
  return Bun.nanoseconds() - started;
}

// Warm-up keeps the first-call JIT cost out of the measurement.
await sdkDispatch(200);
await mcpDispatch(200);

const sdkNanos = await sdkDispatch(ITERATIONS);
const mcpNanos = await mcpDispatch(ITERATIONS);
const totalNanos = sdkNanos + mcpNanos;

console.error(`sdk dispatch: ${Math.round(ITERATIONS / (sdkNanos / 1e9))} ops/sec`);
console.error(`mcp dispatch: ${Math.round(ITERATIONS / (mcpNanos / 1e9))} ops/sec`);
console.log(
  JSON.stringify({
    opsPerSec: Math.round((ITERATIONS * 2) / (totalNanos / 1e9)),
    iterations: ITERATIONS * 2,
  })
);
