/**
 * Deterministic micro-benchmark for SDK/MCP dispatch.
 *
 * Prints the metrics JSON on the last line: {"opsPerSec": N, "iterations": M}.
 */
import { AccountServiceClient, SDK_ENDPOINTS, type JsonObject } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const ITERATIONS = 10_000;

const payload: JsonObject = { accountHolderCode: "AH1", probe: true };

const fetchStub = (async (): Promise<Response> =>
  new Response(JSON.stringify({ resultCode: "Success" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

const client = new AccountServiceClient({ fetch: fetchStub, maxRetries: 0 });
const tools = MCP_TOOLS;

async function run(): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const endpoint = SDK_ENDPOINTS[i % SDK_ENDPOINTS.length];
    const tool = tools[i % tools.length];
    if (endpoint === undefined || tool === undefined) {
      throw new Error("empty dispatch table");
    }
    await client.invoke(endpoint.path, payload);
    tool.inputSchema.safeParse(payload);
  }
  const elapsedMs = performance.now() - started;
  return ITERATIONS / (elapsedMs / 1000);
}

const opsPerSec = await run();
console.log(JSON.stringify({ opsPerSec: Math.round(opsPerSec), iterations: ITERATIONS }));
