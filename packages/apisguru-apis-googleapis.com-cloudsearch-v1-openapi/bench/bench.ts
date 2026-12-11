/**
 * Deterministic micro-benchmark for SDK and MCP dispatch throughput.
 *
 * Dispatches at least 10000 real operations through the SDK transport and the
 * MCP tool layer against an in-memory fetch stub (no network), then prints the
 * measured throughput as the last line: `{"opsPerSec": N, "iterations": M}`.
 */
import { CloudSearchClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, callMcpTool } from "../src/mcp";

const ITERATIONS = 12_000;
const BASE = "https://cloudsearch.googleapis.com";

const fastFetch = (async (): Promise<Response> =>
  new Response(JSON.stringify({ name: "operations/1", hasMoreResults: false }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as typeof globalThis.fetch;

const client = new CloudSearchClient({ baseUrl: BASE, token: "bench-token", fetch: fastFetch, maxRetries: 0 });

/** Fills every `{placeholder}` of a path template with a safe value. */
function pathParamsFor(path: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      params[name] = "datasources/1";
    }
  }
  return params;
}

const endpointRows = SDK_ENDPOINTS.map((endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  pathParams: pathParamsFor(endpoint.path),
}));

const mcpToolNames = MCP_TOOLS.map((tool) => tool.name);
const mcpArgsByName: Record<string, unknown> = {
  get_operation: { name: "operations/1" },
  search: { body: { query: "bench" } },
};

let checksum = 0;

async function runIteration(index: number): Promise<void> {
  const row = endpointRows[index % endpointRows.length];
  if (row !== undefined) {
    const result = await client.request<Record<string, unknown>>(row.method, row.path, {
      pathParams: row.pathParams,
    });
    checksum += Object.keys(result ?? {}).length;
  }
  const toolName = mcpToolNames[index % mcpToolNames.length];
  const args = toolName === undefined ? {} : (mcpArgsByName[toolName] ?? {});
  if (toolName !== undefined && Object.keys(args).length > 0) {
    const output = await callMcpTool(toolName, args, client);
    checksum += output === undefined ? 0 : 1;
  }
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i++) {
  await runIteration(i);
  if (i % 1000 === 0) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

if (checksum < 0) {
  throw new Error("unreachable checksum");
}

console.log(`bench: ${ITERATIONS} dispatches in ${elapsedMs.toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
