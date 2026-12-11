/**
 * Deterministic micro-benchmark for the Mux SDK transport and MCP dispatch.
 *
 * Every iteration performs a real dispatch: URL resolution, header guards,
 * body serialization, the fetch round-trip (against an in-process mock) and
 * response parsing. The last line printed is JSON:
 * `{"opsPerSec": N, "iterations": M}`.
 */
import { MuxClient } from "../src/client";
import { MCP_TOOLS_BY_NAME, type McpTool } from "../src/mcp";

/** Dispatches per measured run; the reported `iterations` is at least this. */
const ITERATIONS = 12_000;

/** Warm-up dispatches excluded from the measurement. */
const WARMUP = 500;

const encoder = new TextEncoder();

const bodyBytes = encoder.encode(JSON.stringify({ data: { id: "asset-1", status: "ready" } }));

const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = String(input);
  if (url.includes("/broken")) return new Response("", { status: 500 });
  init?.signal?.throwIfAborted();
  return new Response(bodyBytes, { status: 200, headers: { "Content-Type": "application/json" } });
}) as typeof globalThis.fetch;

const client = new MuxClient({
  baseUrl: "https://api.mux.com",
  tokenId: "bench-id",
  tokenSecret: "bench-secret",
  fetch: mockFetch,
  maxRetries: 0,
});

function requiredTool(name: string): McpTool {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) throw new Error(`bench requires the ${name} tool`);
  return tool;
}

const getAssetTool = requiredTool("get_asset");
const createAssetTool = requiredTool("create_asset");

const body = { playback_policy: ["public"], input: [{ url: "https://example.com/v.mp4" }] };

async function dispatch(index: number): Promise<void> {
  if (index % 3 === 0) {
    await client.request("GET", "/video/v1/assets", { query: { limit: 10, page: index % 7 } });
  } else if (index % 3 === 1) {
    await getAssetTool.handler({ asset_id: `asset-${index}` }, client);
  } else {
    await createAssetTool.handler({ body }, client);
  }
}

for (let i = 0; i < WARMUP; i++) await dispatch(i);

const started = performance.now();
for (let i = 0; i < ITERATIONS; i++) await dispatch(i);
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(`mux sdk+mcp dispatch: ${ITERATIONS} iterations in ${elapsedMs.toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
