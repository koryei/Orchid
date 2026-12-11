import { EdrvClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import type { JsonValue, SdkEndpoint } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import type { McpTool } from "../src/mcp";

/**
 * Deterministic micro-benchmark for the eDRV SDK and MCP dispatch layer.
 *
 * Every iteration exercises real code paths: URL templating, query encoding,
 * header construction, JSON transport, MCP schema validation and MCP handler
 * dispatch. The transport is an in-process mock so the numbers reflect SDK
 * overhead rather than network latency.
 *
 * Prints a single JSON line: {"opsPerSec": number, "iterations": number}
 */

const ITERATIONS = 12_000;

const payload: JsonValue = {
  ok: true,
  result: [{ id: "cs-1", online: true, connectors: [{ id: 1, power: 22 }] }],
};

const fetchImpl = (async (): Promise<Response> =>
  new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

const client = new EdrvClient({
  baseUrl: "https://api.edrv.io",
  token: "bench-token",
  fetch: fetchImpl,
  maxRetries: 0,
});

function requireEndpoint(): SdkEndpoint {
  const first = SDK_ENDPOINTS[0];
  if (!first) {
    throw new Error("SDK_ENDPOINTS must not be empty");
  }
  return first;
}

function requireTool(name: string): McpTool {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`MCP tool ${name} is required for the benchmark`);
  }
  return tool;
}

const endpoint = requireEndpoint();
const stationTool = requireTool("get_charge_stations");
const query = { online: true, paginate_limit: 10 };
const expectedUrl = `https://api.edrv.io${endpoint.path}?online=true&paginate_limit=10`;

if (MCP_TOOLS.length === 0) {
  throw new Error("MCP_TOOLS must not be empty");
}

let dispatched = 0;

async function runIteration(index: number): Promise<void> {
  if (buildUrl("https://api.edrv.io", endpoint.path, undefined, query) !== expectedUrl) {
    throw new Error("buildUrl produced an unexpected URL");
  }
  if (index % 3 === 0) {
    const response = await client.getChargeStations(query);
    if (response === null) {
      throw new Error("SDK dispatch returned an empty response");
    }
    dispatched += 1;
  } else if (index % 3 === 1) {
    const parsed = stationTool.inputSchema.safeParse(query);
    if (!parsed.success) {
      throw new Error("MCP schema rejected a valid payload");
    }
    dispatched += 1;
  } else {
    const response = await callMcpTool("get_charge_stations", query, client);
    if (response === null) {
      throw new Error("MCP dispatch returned an empty response");
    }
    dispatched += 1;
  }
}

async function main(): Promise<void> {
  // Warm up the JIT and the fetch double before measuring.
  for (let i = 0; i < 500; i++) {
    await runIteration(i);
  }
  dispatched = 0;

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    await runIteration(i);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  if (dispatched !== ITERATIONS) {
    throw new Error(`expected ${ITERATIONS} dispatches, observed ${dispatched}`);
  }

  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
