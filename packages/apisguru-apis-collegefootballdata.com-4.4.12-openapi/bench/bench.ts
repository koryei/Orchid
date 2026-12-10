import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

/**
 * Deterministic micro-benchmark: dispatches real SDK calls and real MCP tool
 * handlers through an in-memory transport and prints one JSON metrics line.
 */

const ITERATIONS = 12_000;

const payload = new TextEncoder().encode('[{"id":1,"school":"Alabama"}]');

function response(): Response {
  return new Response(payload.slice(), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

async function measure(run: (index: number) => Promise<unknown>): Promise<number> {
  for (let i = 0; i < 100; i += 1) {
    await run(i);
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await run(i);
  }
  const elapsedMs = performance.now() - started;
  return Math.round((ITERATIONS / elapsedMs) * 1000);
}

const client = new OrchidClient({
  fetch: () => Promise.resolve(response()),
  baseUrl: "https://api.collegefootballdata.com",
  maxRetries: 0,
});

const server = createMcpServer(client);
const toolNames = MCP_TOOLS.filter((tool) => tool.inputSchema.safeParse({}).success).map((tool) => tool.name);

const sdkOpsPerSec = await measure((index) => {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (!endpoint) {
    throw new Error("no endpoint");
  }
  return client.call("GET", endpoint.path, { page: index });
});

const mcpOpsPerSec = await measure(async (index) => {
  const name = toolNames[index % toolNames.length];
  if (!name) {
    throw new Error("no tool");
  }
  const result = await server.callTool(name, {});
  if (result.isError) {
    throw new Error(`tool ${name} failed`);
  }
  return result;
});

console.log(
  JSON.stringify({
    opsPerSec: Math.min(sdkOpsPerSec, mcpOpsPerSec),
    iterations: ITERATIONS,
    sdkOpsPerSec,
    mcpOpsPerSec,
    endpoints: SDK_ENDPOINTS.length,
    tools: MCP_TOOLS.length,
  })
);
