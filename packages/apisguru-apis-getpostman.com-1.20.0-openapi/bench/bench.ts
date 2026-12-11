#!/usr/bin/env bun
/**
 * Deterministic micro-benchmark for the Postman SDK and its MCP tools.
 *
 * Runs at least 10000 dispatches through a zero-latency in-memory transport and
 * prints the measured throughput as JSON on the last line.
 */
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 20_000;

function staticResponse(): Response {
  return new Response(JSON.stringify({ ok: true, items: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

/** In-memory transport so the benchmark measures SDK dispatch, not the network. */
const client = new OrchidClient({
  baseUrl: "http://127.0.0.1:1",
  apiKey: "PMAK-bench",
  maxRetries: 0,
  fetch: async () => staticResponse(),
});

const tools = createMcpTools(client);
const toolByName = new Map(tools.map((tool) => [tool.name, tool]));

function parameterRow(path: string): Record<string, string> {
  const row: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key !== undefined) {
      row[key] = `bench-${key}`;
    }
  }
  return row;
}

interface Dispatch {
  method: string;
  path: string;
  params: Record<string, string>;
}

const dispatches: Dispatch[] = SDK_ENDPOINTS.map((endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  params: parameterRow(endpoint.path),
}));

async function runOnce(index: number): Promise<void> {
  const dispatch = dispatches[index % dispatches.length];
  if (!dispatch) return;
  const url = client.buildUrl(
    dispatch.path.replace(/\{([^}]+)\}/g, (match: string, key: string) => dispatch.params[key] ?? match),
    { workspace: "ws-bench" }
  );
  if (url.pathname.length === 0) {
    throw new Error("empty path");
  }
  if (index % 4 === 0) {
    const tool = toolByName.get("single_api");
    if (tool) {
      await tool.handler({ apiId: "bench-api" });
    }
    return;
  }
  await client.call(dispatch.method, dispatch.path, {
    path: dispatch.params,
    query: { workspace: "ws-bench" },
    body: dispatch.method === "GET" || dispatch.method === "DELETE" ? undefined : { bench: true },
  });
}

async function main(): Promise<void> {
  const warmup = 2_000;
  for (let i = 0; i < warmup; i += 1) {
    await runOnce(i);
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await runOnce(i);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(
    `dispatched ${ITERATIONS} SDK/MCP calls over ${dispatches.length} endpoints in ${elapsedMs.toFixed(1)}ms`
  );
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
