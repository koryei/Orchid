/**
 * Deterministic micro-benchmark for SDK + MCP dispatch.
 *
 * Runs at least 10,000 real dispatches through the SDK request pipeline and
 * the MCP tool layer against an in-memory fetch, then prints the measured
 * throughput as the last line of output.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;
const STORY_ID = "11111111-1111-4111-8111-111111111111";

const fastFetch: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.pathname.endsWith("/views")) {
    return new Response(JSON.stringify([{ id: "view-1" }]), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify({ id: STORY_ID, title: "bench" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

async function dispatchSdk(client: OrchidClient, index: number): Promise<number> {
  const story = await client.getStory(`${STORY_ID}-${index % 7}`, { full: index % 2 === 0 });
  return story.id === undefined ? 0 : 1;
}

async function dispatchMcp(server: ReturnType<typeof createMcpServer>, index: number): Promise<number> {
  const tool = index % 2 === 0 ? "story_id_get" : "sessions_id_views_get";
  const input = index % 2 === 0 ? { id: STORY_ID } : { session_id: "session-1" };
  const result = await server.callTool(tool, input);
  return result.isError === true ? 0 : 1;
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fastFetch, maxRetries: 0 });
  const server = createMcpServer(client);
  const tools = createMcpTools(client);

  // Warm up so the JIT compiles the hot paths before the timed loop.
  for (let index = 0; index < 500; index += 1) {
    await dispatchSdk(client, index);
    await dispatchMcp(server, index);
  }

  let completed = 0;
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    completed += index % 2 === 0 ? await dispatchSdk(client, index) : await dispatchMcp(server, index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

  console.log(`tools=${tools.length} completed=${completed} elapsedMs=${elapsedMs.toFixed(1)}`);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
