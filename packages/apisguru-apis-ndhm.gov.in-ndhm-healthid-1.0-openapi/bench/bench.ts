/**
 * Deterministic micro-benchmark of the SDK transport and MCP dispatch.
 *
 * Runs a fixed number of in-process dispatches against a stub fetch (no
 * sockets, no timers) and prints the measured throughput as JSON on the last
 * line: `{"opsPerSec": N, "iterations": M}`.
 */
import { HealthIdClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const payload = JSON.stringify({ code: "1", name: "Jharkhand" });

const stubFetch = async (): Promise<Response> =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

async function run(): Promise<{ opsPerSec: number; iterations: number }> {
  const client = new HealthIdClient({
    fetch: stubFetch,
    maxRetries: 0,
    getToken: async () => "bench-token",
  });
  const server = createMcpServer(client);
  const tool = server.listTools()[0];
  if (!tool) {
    throw new Error("MCP server exposes no tools");
  }
  const toolName = tool.name;

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    if (i % 4 === 0) {
      await client.getStates();
    } else if (i % 4 === 1) {
      await client.getDistricts("20");
    } else if (i % 4 === 2) {
      await client.getCert({ token: "bench-token" });
    } else {
      await server.callTool(toolName, {});
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);
  return { opsPerSec, iterations: ITERATIONS };
}

const result = await run();
console.log(JSON.stringify(result));
