/**
 * Deterministic micro-benchmark of the SDK request pipeline and the MCP tool
 * dispatch path. Both loops run against an in-process fetch stub, so the
 * numbers measure Orchid's own code rather than the network.
 *
 * Prints one JSON line: {"opsPerSec": N, "iterations": M}.
 */
import { createClient, createMcpServer } from "../src/index";
import type { LogisticsClientConfig } from "../src/index";

const ITERATIONS = 10_000;
const base = "http://bench.example.test";

const stubFetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  void input;
  void init;
  return new Response(JSON.stringify({ id: "1a8bce3", ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof globalThis.fetch;

const config: LogisticsClientConfig = {
  baseUrl: base,
  fetch: stubFetch,
  appKey: "key-1",
  appToken: "token-1",
  maxRetries: 0,
};

const client = createClient(config);
const server = createMcpServer(client);

async function sdkLoop(iterations: number): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await client.byId("dock_by_id", { path: { dockId: `dock-${i}` } });
  }
  return performance.now() - started;
}

async function mcpLoop(iterations: number): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await server.callTool("dock_by_id", { dockId: `dock-${i}` });
  }
  return performance.now() - started;
}

const sdkMs = await sdkLoop(ITERATIONS);
const mcpMs = await mcpLoop(ITERATIONS);
const totalMs = sdkMs + mcpMs;
const opsPerSec = Math.round((ITERATIONS * 2 * 1000) / totalMs);

console.log(
  JSON.stringify({
    opsPerSec,
    iterations: ITERATIONS,
    dispatches: ITERATIONS * 2,
    sdkOpsPerSec: Math.round((ITERATIONS * 1000) / sdkMs),
    mcpOpsPerSec: Math.round((ITERATIONS * 1000) / mcpMs),
  }),
);
