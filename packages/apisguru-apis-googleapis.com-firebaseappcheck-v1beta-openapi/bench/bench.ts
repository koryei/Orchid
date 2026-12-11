/**
 * Deterministic micro-benchmark for the Firebase App Check SDK and MCP server.
 *
 * Every iteration performs a real SDK dispatch (URL build, path filling,
 * query merge, header sanitisation, token resolution, JSON body validation,
 * fetch, response parse) against an in-memory transport, plus a real MCP tool
 * schema parse and handler dispatch. Prints
 * `{"opsPerSec": number, "iterations": number}` as its final line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools, type McpTool } from "../src/mcp";

const PARENT = "projects/123";
const APP = "projects/123/apps/1:1234567890:ios:abcdef";
const ITERATIONS = 10_000;

const transport: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.pathname.endsWith(":exchangeDebugToken")) {
    return new Response(JSON.stringify({ token: "jwt", ttl: "3600s" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (url.pathname.endsWith("/services")) {
    return new Response(JSON.stringify({ services: [{ name: "oauth2.googleapis.com" }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify({ configs: [{ name: "cfg" }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new OrchidClient({
  fetch: transport,
  accessToken: "bench-token",
  apiKey: "bench-key",
  maxRetries: 0,
});

const tools = createMcpTools(client);
const server = createMcpServer(client);

function requireTool(name: string): McpTool {
  const found = tools.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`benchmark tool missing: ${name}`);
  }
  return found;
}

const debugTokenTool = requireTool("projects_apps_exchange_debug_token");
const batchGetTool = requireTool("projects_apps_app_attest_config_batch_get");

async function round(): Promise<void> {
  await client.exchangeDebugToken(APP, { debugToken: "bench-uuid", limitedUse: false });
  await client.listServices(PARENT, { pageSize: 10, pageToken: "cursor" });
  await client.batchGetAppAttestConfigs(PARENT, ["a", "b", "c"]);
  await debugTokenTool.handler({ app: APP, body: { debugToken: "bench-uuid" } });
  await batchGetTool.handler({ parent: PARENT, names: ["a", "b"] });
  await server.callTool("projects_services_list", { parent: PARENT, pageSize: 5 });
}

async function main(): Promise<void> {
  await round();
  const startedAt = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await round();
  }
  const elapsedMs = performance.now() - startedAt;
  const opsPerSec = Math.round((ITERATIONS * 1_000) / elapsedMs);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
