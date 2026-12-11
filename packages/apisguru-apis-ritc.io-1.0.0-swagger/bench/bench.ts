import { RitcClient, SDK_ENDPOINTS } from "../src/client";
import { createMcpTools } from "../src/mcp";

/**
 * Deterministic micro-benchmark over the real SDK and MCP dispatch paths.
 *
 * The injected fetch resolves immediately, so the measured work is the SDK's
 * own URL building, parameter validation, header assembly, response parsing
 * and the MCP Zod validation + handler dispatch around it.
 */
const ITERATIONS = 12_000;

function fastFetch(): typeof globalThis.fetch {
  return (async () => new Response(JSON.stringify([{ id: "bench" }]), {
    status: 200,
    headers: { "content-type": "application/json" },
  })) as typeof globalThis.fetch;
}

const client = new RitcClient({ fetch: fastFetch(), apiKey: "bench-key", maxRetries: 0 });
const tools = createMcpTools(client);
const channelTool = tools.find((tool) => tool.name === "list_channels");
const userTool = tools.find((tool) => tool.name === "get_app_user");

if (channelTool === undefined || userTool === undefined) {
  throw new Error("benchmark requires the list_channels and get_app_user tools");
}

const endpoint = SDK_ENDPOINTS[0];
if (endpoint === undefined) {
  throw new Error("benchmark requires at least one SDK endpoint");
}

async function dispatch(index: number): Promise<void> {
  switch (index % 4) {
    case 0:
      await client.request("GET", "/channels", {});
      break;
    case 1:
      await channelTool.handler({});
      break;
    case 2:
      await userTool.handler({ user_id: `user-${index}` });
      break;
    default:
      await client.request(endpoint.method, endpoint.path.replace(/\{[^}]+\}/g, "x-1"), {});
      break;
  }
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatch(index);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1_000);

console.log(`sdk+mcp dispatch benchmark: ${ITERATIONS} iterations in ${elapsedMs.toFixed(1)} ms`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
