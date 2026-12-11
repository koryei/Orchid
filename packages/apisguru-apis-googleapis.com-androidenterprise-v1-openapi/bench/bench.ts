import { SDK_ENDPOINTS, OrchidClient, type CallArgs, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

/**
 * Deterministic dispatch benchmark for the SDK and the MCP layer.
 *
 * No socket is opened: a synchronous in-memory fetch stands in for the
 * network, so the measured work is argument validation, URL building,
 * path substitution, header assembly, JSON serialization and parsing.
 * The last printed line is JSON: {"opsPerSec": N, "iterations": M}.
 */

const SDK_ITERATIONS = 10_000;
const MCP_ITERATIONS = 2_000;
const BASE_URL = "http://bench.local";
const SAMPLE_BODY = JSON.stringify({ enterprise: [{ id: "ent-1", name: "Bench, Inc." }] });

const benchFetch: FetchLike = async () =>
  new Response(SAMPLE_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

function fillTemplate(path: string): string {
  return path.replace(/\{([^{}]+)\}/g, (_match, name: string) => `id-${name}`);
}

function callArgsFor(path: string): CallArgs {
  const pathParams: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      pathParams[name] = `id-${name}`;
    }
  }
  return { pathParams, query: { maxResults: 10, language: "en-US" } };
}

interface PreparedCall {
  readonly method: string;
  readonly path: string;
  readonly args: CallArgs;
}

const prepared: readonly PreparedCall[] = SDK_ENDPOINTS.map((endpoint) => ({
  method: endpoint.method,
  path: fillTemplate(endpoint.path),
  args: callArgsFor(endpoint.path),
}));

const client = new OrchidClient({ baseUrl: BASE_URL, fetch: benchFetch, accessToken: "bench-token" });
const tools: readonly McpTool[] = createMcpTools(client);

function mcpInput(tool: McpTool): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const match of tool.path.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      input[name] = `id-${name}`;
    }
  }
  if (tool.method === "POST" || tool.method === "PUT") {
    input.body = { name: "bench" };
  }
  return input;
}

async function runSdkPasses(passes: number): Promise<number> {
  let dispatches = 0;
  for (let pass = 0; pass < passes; pass += 1) {
    for (const call of prepared) {
      await client.call(call.method, call.path, call.args);
      dispatches += 1;
    }
  }
  return dispatches;
}

async function runMcpPasses(passes: number): Promise<number> {
  let dispatches = 0;
  for (let pass = 0; pass < passes; pass += 1) {
    for (const tool of tools) {
      await tool.handler(mcpInput(tool));
      dispatches += 1;
    }
  }
  return dispatches;
}

async function main(): Promise<void> {
  const sdkPasses = Math.ceil(SDK_ITERATIONS / prepared.length);
  const mcpPasses = Math.ceil(MCP_ITERATIONS / tools.length);

  await runSdkPasses(1);
  await runMcpPasses(1);

  const started = performance.now();
  const sdkDispatches = await runSdkPasses(sdkPasses);
  const mcpDispatches = await runMcpPasses(mcpPasses);
  const elapsedMs = performance.now() - started;

  const iterations = sdkDispatches + mcpDispatches;
  const opsPerSec = Math.max(1, Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000));
  console.log(
    JSON.stringify({
      opsPerSec,
      iterations,
      sdkDispatches,
      mcpDispatches,
      endpoints: SDK_ENDPOINTS.length,
      elapsedMs: Math.round(elapsedMs * 1000) / 1000,
    })
  );
}

await main();
