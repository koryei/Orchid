/**
 * Deterministic dispatch benchmark.
 *
 * Measures real SDK request dispatch (URL building, header assembly, body
 * encoding, response parsing) and real MCP tool dispatch (Zod validation plus
 * handler execution) against an in-process fetch double, then prints the
 * metrics as the last line of stdout.
 */
import { SDK_ENDPOINTS, TwilioChatClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const PAYLOAD = JSON.stringify({ sid: "IS00000000000000000000000000000001", friendly_name: "Acme Chat" });

const fetchDouble: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new TwilioChatClient({
  fetch: fetchDouble,
  accountSid: "AC00000000000000000000000000000000",
  authToken: "bench-token",
  maxRetries: 0,
  baseDelayMs: 0,
});

const server = createMcpServer(client);

const SDK_ROUNDS = 200;
const MCP_ROUNDS = 40;

function pathParamsFor(path: string): Record<string, string> {
  return Object.fromEntries([...path.matchAll(/\{([^}]+)\}/g)].map((match) => [String(match[1]), "IS0001"]));
}

async function dispatchSdk(): Promise<number> {
  let count = 0;
  for (let round = 0; round < SDK_ROUNDS; round += 1) {
    for (const endpoint of SDK_ENDPOINTS) {
      await client.request(endpoint.method, endpoint.path, {
        pathParams: pathParamsFor(endpoint.path),
        query: endpoint.method === "GET" ? { PageSize: 20 } : undefined,
        form: endpoint.method === "POST" ? { FriendlyName: "Acme Chat" } : undefined,
      });
      count += 1;
    }
  }
  return count;
}

async function dispatchMcp(): Promise<number> {
  let count = 0;
  for (let round = 0; round < MCP_ROUNDS; round += 1) {
    for (const tool of server.tools) {
      await server.callTool(tool.name, pathParamsFor(tool.path));
      count += 1;
    }
  }
  return count;
}

const started = performance.now();
const sdkIterations = await dispatchSdk();
const mcpIterations = await dispatchMcp();
const elapsedMs = performance.now() - started;
const iterations = sdkIterations + mcpIterations;
const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

console.log(`sdk dispatches: ${sdkIterations}`);
console.log(`mcp dispatches: ${mcpIterations}`);
console.log(`elapsed ms: ${elapsedMs.toFixed(2)}`);
console.log(JSON.stringify({ opsPerSec, iterations }));
