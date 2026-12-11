import { MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/index";

/**
 * Deterministic micro-benchmark: measures real SDK transport dispatch and real
 * MCP tool handler dispatch against an in-process fetch stub.
 *
 * Prints `{"opsPerSec": number, "iterations": number}` as its last line.
 */

const ITERATIONS = 10_000;

const stubFetch: FetchLike = async () =>
  new Response(JSON.stringify({ ok: true, id: "bench" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

function concretePath(template: string): string {
  return template.replace(/\{[^}]+\}/g, "me");
}

const sdkRoutes = SDK_ENDPOINTS.map((endpoint) => ({
  method: endpoint.method,
  path: concretePath(endpoint.path),
}));

const mcpTools = MCP_TOOLS.filter(
  (tool) =>
    tool.name === "gmail_users_getProfile" ||
    tool.name === "gmail_users_labels_list" ||
    tool.name === "gmail_users_messages_list"
);

async function run(): Promise<void> {
  const client = new OrchidClient({ fetch: stubFetch, accessToken: "bench-token" });

  for (const route of sdkRoutes) {
    await client.call<unknown>(route.method, route.path, { query: { maxResults: 5 } });
  }
  for (const tool of mcpTools) {
    await tool.handler({ userId: "me", maxResults: 5 });
  }

  const started = performance.now();
  let iterations = 0;
  for (let index = 0; index < ITERATIONS; index += 1) {
    const route = sdkRoutes[index % sdkRoutes.length];
    if (route) {
      await client.call<unknown>(route.method, route.path, { query: { maxResults: 5 } });
    }
    const tool = mcpTools[index % mcpTools.length];
    if (tool) {
      await tool.handler({ userId: "me", maxResults: 5 });
    }
    iterations += 1;
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 1)) * 1_000);

  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
