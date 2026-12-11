/**
 * Deterministic micro-benchmark for the Apicurio Registry SDK + MCP dispatch.
 *
 * Every iteration performs a real `OrchidClient.dispatch` call (through the
 * real URL builder, header validation and response parser) against an
 * in-memory fetch, alternating with a real MCP tool handler invocation.
 *
 * The last line printed is JSON: {"opsPerSec": N, "iterations": M}.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;
const BASE = "https://registry.example.com/apis/registry/v2";
const PAYLOAD = JSON.stringify({
  createdOn: "2024-01-01T00:00:00Z",
  createdBy: "bench",
  version: "1",
  type: "OPENAPI",
  globalId: 1,
  id: "bench-artifact",
  contentId: 7,
  state: "ENABLED",
});

/** In-memory transport: no sockets, no timers, deterministic payloads. */
const memoryFetch: FetchLike = async () => {
  return new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });
};

const client = new OrchidClient({ baseUrl: BASE, fetch: memoryFetch, maxRetries: 0 });
const mcp = createMcpServer(client);
const tool = mcp.tools.find((entry) => entry.name === "get_artifact_metadata");
if (!tool) {
  throw new Error("benchmark requires the get_artifact_metadata MCP tool");
}

async function dispatchOnce(index: number): Promise<unknown> {
  return client.dispatch({
    method: "GET",
    path: "/groups/{groupId}/artifacts/{artifactId}/meta",
    pathParams: [`group-${index % 7}`, "bench-artifact"],
  });
}

async function mcpOnce(index: number): Promise<unknown> {
  return tool?.handler({ groupId: `group-${index % 7}`, artifactId: "bench-artifact" });
}

async function main(): Promise<void> {
  // Warm-up keeps the measurement out of the JIT interpreter.
  for (let i = 0; i < 200; i += 1) {
    await dispatchOnce(i);
    await mcpOnce(i);
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    if (i % 2 === 0) {
      await dispatchOnce(i);
    } else {
      await mcpOnce(i);
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log("bench: apicurio registry SDK + MCP dispatch");
  console.log(`bench: ${ITERATIONS} iterations in ${elapsedMs.toFixed(1)} ms`);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
