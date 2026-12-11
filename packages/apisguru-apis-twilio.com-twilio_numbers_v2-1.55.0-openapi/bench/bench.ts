/**
 * Deterministic dispatch micro-benchmark: measures real SDK transport calls and
 * real MCP tool handler dispatches against an in-process fetch, then prints the
 * metrics as JSON on the last line.
 */
import { NumbersClient } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, type McpTool } from "../src/mcp";

const ITERATIONS = 10_000;
const BASE_URL = "https://numbers.twilio.com";
const BUNDLE_SID = "BU00000000000000000000000000000001";

/** In-process transport: no sockets, no timers, just a resolved JSON body. */
const stubFetch = (async (): Promise<Response> =>
  new Response(JSON.stringify({ sid: BUNDLE_SID, results: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

const client = new NumbersClient({ baseUrl: BASE_URL, authorization: "Basic dGVzdDp0ZXN0", fetch: stubFetch, maxRetries: 0 });

/** Looks up a tool that the benchmark depends on, failing loudly if absent. */
function requireTool(name: string): McpTool {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) throw new Error(`bench requires the ${name} MCP tool`);
  return tool;
}

const fetchBundleTool = requireTool("fetch_bundle");
const listBundlesTool = requireTool("list_bundles");
const fetchArgs = { Sid: BUNDLE_SID };
const listArgs = { Status: "draft", PageSize: 5 };

async function run(): Promise<void> {
  // Warm up both paths so the measurement is not dominated by first-call costs.
  for (let i = 0; i < 200; i++) {
    await client.fetchBundle(BUNDLE_SID);
    await fetchBundleTool.handler(fetchArgs, client);
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    await client.fetchBundle(BUNDLE_SID);
    await fetchBundleTool.handler(fetchArgs, client);
    if (i % 8 === 0) {
      await client.listBundles({ Status: "draft" });
      await listBundlesTool.handler(listArgs, client);
    }
  }
  const elapsedMs = performance.now() - started;
  const dispatches = ITERATIONS + ITERATIONS + Math.ceil(ITERATIONS / 8) * 2;
  const opsPerSec = Math.round((dispatches / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: dispatches, elapsedMs: Math.round(elapsedMs), tools: MCP_TOOLS.length }));
}

await run();
