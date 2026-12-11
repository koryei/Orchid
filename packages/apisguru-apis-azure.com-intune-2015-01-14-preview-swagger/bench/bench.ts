import { IntuneClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { OAuthTokenProvider } from "../src/oauth";

/**
 * Dispatch benchmark: drives real SDK and MCP dispatch paths against an
 * in-memory fetch (no sockets), then prints JSON metrics on the last line.
 */

const MIN_ITERATIONS = 10_000;

function jsonResponse(): Response {
  return new Response(JSON.stringify({ value: [{ id: "1", name: "bench" }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

const tools = createMcpTools(new IntuneClient());
const toolNames = tools.map((tool) => tool.name);

async function run(iterations: number): Promise<void> {
  let tokenCalls = 0;
  const tokens = new OAuthTokenProvider({
    refresh: async () => {
      tokenCalls += 1;
      return { accessToken: "bench-token", expiresInMs: 3_600_000 };
    },
  });
  const client = new IntuneClient({
    fetch: async () => jsonResponse(),
    tokenProvider: tokens,
  });
  const mcpTools = createMcpTools(client);
  const sample = mcpTools[0];

  for (let index = 0; index < iterations; index += 1) {
    const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
    if (!endpoint) {
      throw new Error("empty endpoint manifest");
    }
    client.buildUrl(endpoint.path.replace(/\{\w+\}/g, "v"), { "api-version": client.apiVersion });
    await client.getLocations({ top: index % 50 });
    if (sample) {
      await sample.handler({});
    }
    if (index % 100 === 0) {
      await Promise.all([tokens.getToken(), tokens.getToken(), tokens.getToken()]);
    }
  }
  if (tokenCalls !== 1) {
    throw new Error(`single-flight refresh violated: ${tokenCalls} refreshes`);
  }
}

const iterations = Math.max(MIN_ITERATIONS, Number(process.env.BENCH_ITERATIONS ?? MIN_ITERATIONS));
await run(Math.min(iterations, 1_000));

const started = performance.now();
await run(iterations);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(`dispatched ${iterations} iterations across ${SDK_ENDPOINTS.length} endpoints and ${toolNames.length} tools`);
console.log(JSON.stringify({ opsPerSec, iterations }));
