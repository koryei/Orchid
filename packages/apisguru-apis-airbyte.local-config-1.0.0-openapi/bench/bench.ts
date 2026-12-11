/**
 * Deterministic micro-benchmark for the Airbyte SDK and MCP dispatch paths.
 *
 * The benchmark drives real `AirbyteClient.request` calls and real MCP tool
 * handlers against an in-memory mock transport (no sockets, no timers), then
 * prints a single JSON line: `{"opsPerSec": <number>, "iterations": <number>}`.
 *
 * Run with `bun bench/bench.ts`.
 */
import { AirbyteClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, callMcpTool } from "../src/mcp";

const BASE = "http://localhost:8000/api";
const WORKSPACE_ID = "3f0a6b0e-4a1b-4d6c-9f0e-7c5b2d1a8e44";
const ITERATIONS = 12_000;
const WARMUP = 500;

const HEALTH_TOOL = "get_health_check";
const WORKSPACE_TOOL = "get_workspace";
const HEALTH_ENDPOINT = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === "getHealthCheck");
const WORKSPACE_ENDPOINT = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === "getWorkspace");

if (HEALTH_ENDPOINT === undefined || WORKSPACE_ENDPOINT === undefined) {
  throw new Error("benchmark requires the health and workspace endpoints in SDK_ENDPOINTS");
}
if (MCP_TOOLS.length !== SDK_ENDPOINTS.length) {
  throw new Error("benchmark requires one MCP tool per SDK endpoint");
}

/** In-memory transport returning canned bodies keyed by path. */
const fetchStub = async (input: RequestInfo | URL): Promise<Response> => {
  const url = String(input);
  if (url.endsWith("/v1/health")) {
    return new Response('{"available":true}', {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify({ workspaceId: WORKSPACE_ID, name: "Default", slug: "default" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new AirbyteClient({
  baseUrl: BASE,
  username: "airbyte",
  password: "password",
  fetch: fetchStub as typeof globalThis.fetch,
  maxRetries: 0,
});

async function dispatch(index: number): Promise<void> {
  if (index % 4 === 0) {
    await client.getHealthCheck();
    return;
  }
  if (index % 4 === 1) {
    await client.getWorkspace({ workspaceId: WORKSPACE_ID });
    return;
  }
  if (index % 4 === 2) {
    await callMcpTool(HEALTH_TOOL, {}, client);
    return;
  }
  await callMcpTool(WORKSPACE_TOOL, { workspaceId: WORKSPACE_ID }, client);
}

async function run(iterations: number): Promise<void> {
  for (let index = 0; index < iterations; index += 1) {
    await dispatch(index);
  }
}

await run(WARMUP);

const startedAt = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - startedAt;
const opsPerSec = elapsedMs > 0 ? (ITERATIONS / elapsedMs) * 1000 : 0;

console.log(JSON.stringify({ opsPerSec: Math.round(opsPerSec), iterations: ITERATIONS }));
