/** Deterministic SDK + MCP dispatch benchmark; last stdout line is the metric JSON. */

import { OrchidClient, SDK_ENDPOINTS, type FetchLike, type JsonValue } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const BASE_URL = "https://bench.local";
const BODY = '{"results":[{"id":1,"title":"Pride"}],"offset":0,"limit":1}';

const benchFetch: FetchLike = async () => new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ baseUrl: BASE_URL, fetch: benchFetch, apiKey: "bench-key" });
const mcp = createMcpServer(client);

const operations = Object.entries(client as unknown as Record<string, unknown>)
  .filter(([key, value]) => typeof value === "function" && !key.startsWith("_") && key !== "operate" && key !== "request" && key !== "buildUrl")
  .map(([key]) => key);

const toolNames = MCP_TOOLS.map((tool) => tool.name);

/** Closes a microtask chain so the loop measures dispatch, not queue depth. */
function settle(value: unknown): void {
  void value;
}

async function run(): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const endpoint = SDK_ENDPOINTS[i % SDK_ENDPOINTS.length];
    const url = client.buildUrl(endpoint?.path ?? "/health", { limit: i % 5, offset: i % 3 });
    if (!url.href.startsWith(BASE_URL)) {
      throw new Error("bench URL escaped the base origin");
    }
    const name = operations[i % operations.length] ?? "health";
    const method = (client as unknown as Record<string, (arg?: unknown) => Promise<JsonValue>>)[name];
    if (method === undefined) {
      throw new Error(`bench dispatch target missing: ${name}`);
    }
    settle(await method({ limit: 1 }));
    const tool = toolNames[i % toolNames.length] ?? "health";
    settle(await mcp.callTool(tool, {}));
  }
  const elapsedMs = performance.now() - started;
  return (ITERATIONS / elapsedMs) * 1000;
}

const opsPerSec = await run();
console.log(
  `dispatched ${ITERATIONS} SDK/MCP iterations across ${operations.length} operations and ${toolNames.length} MCP tools`
);
console.log(JSON.stringify({ opsPerSec: Math.round(opsPerSec), iterations: ITERATIONS }));
