import { DFR_SERVICES, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

/**
 * Deterministic micro-benchmark over the real SDK and MCP dispatch paths.
 *
 * Nothing is mocked away: every iteration builds a real URL, encodes a real
 * form body, crosses the fetch boundary (served in-process by a tiny local
 * `Bun.serve` instance), decodes the JSON payload and sanitizes it. The MCP
 * half reuses the very same client through a real Zod `safeParse`.
 *
 * The last line printed is always `{"opsPerSec": N, "iterations": M}`.
 */

const ITERATIONS = 12_000;

const payload = JSON.stringify({ Results: { Message: "Success", RegistryID: "110020837601", Permits: [] } });

const server = Bun.serve({
  port: 0,
  fetch: () => new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } }),
});

const client = new OrchidClient({ baseUrl: `http://127.0.0.1:${server.port}`, maxRetries: 0 });
const tools = createMcpTools(client);
const mcp = createMcpServer(client);

const dataTool = tools.find((tool) => tool.name === "getDfr");
if (!dataTool) {
  throw new Error("benchmark requires the getDfr MCP tool");
}
const toolCount = tools.length;

function serviceAt(index: number): (typeof DFR_SERVICES)[number] {
  return DFR_SERVICES[index % DFR_SERVICES.length] ?? "get_dfr";
}

async function runSdk(iterations: number): Promise<void> {
  for (let i = 0; i < iterations; i += 1) {
    const service = serviceAt(i);
    const url = client.buildUrl(`/dfr_rest_services.${service}`, { p_id: String(100000 + i), output: "JSON" });
    if (url.searchParams.get("output") !== "JSON") {
      throw new Error("benchmark URL invariant broken");
    }
    const result = await client.call("GET", service, { p_id: String(i), p_system: "CWA" });
    if (result.Results?.Message !== "Success") {
      throw new Error("benchmark payload invariant broken");
    }
  }
}

async function runMcp(iterations: number): Promise<void> {
  for (let i = 0; i < iterations; i += 1) {
    if (!dataTool.inputSchema.safeParse({ p_id: String(i) }).success) {
      throw new Error("benchmark schema invariant broken");
    }
    const result = await mcp.callTool("getDfr", { p_id: String(i), p_system: "CWA" });
    if (result.isError === true) {
      throw new Error("benchmark MCP dispatch failed");
    }
  }
}

if (SDK_ENDPOINTS.length === 0 || toolCount === 0) {
  throw new Error("benchmark requires a populated endpoint and tool table");
}

const started = performance.now();
await runSdk(ITERATIONS);
await runMcp(ITERATIONS);
const elapsedMs = performance.now() - started;

server.stop(true);

const totalIterations = ITERATIONS * 2;
const opsPerSec = Math.round((totalIterations / Math.max(elapsedMs, 0.001)) * 1000);

console.log(`sdk+mcp dispatch: ${totalIterations} iterations in ${elapsedMs.toFixed(1)} ms`);
console.log(JSON.stringify({ opsPerSec, iterations: totalIterations }));
