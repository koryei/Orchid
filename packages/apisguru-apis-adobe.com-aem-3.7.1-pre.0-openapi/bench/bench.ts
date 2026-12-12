/**
 * Dispatch benchmark: >= 10000 real SDK/MCP dispatch iterations.
 *
 * Prints, as its last line, JSON `{"opsPerSec": N, "iterations": M}`.
 */
import { AemClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;

let dispatched = 0;

const fetchStub = (): Promise<Response> => {
  dispatched += 1;
  return Promise.resolve(new Response('{"status":"ok"}', { status: 200, headers: { "Content-Type": "application/json" } }));
};

const client = new AemClient({ baseUrl: "http://bench.local", fetch: fetchStub, maxRetries: 0 });
const server = createMcpServer(client);
const tools = createMcpTools(client);
const info = tools.find((tool) => tool.operationId === "getAemProductInfo");
const health = tools.find((tool) => tool.operationId === "getAemHealthCheck");

if (info === undefined || health === undefined) {
  throw new Error("benchmark tools missing from the MCP catalogue");
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await info.handler({});
  await health.handler({ tags: `tag-${i % 7}`, combineTagsOr: i % 2 === 0 });
  if (i % 10 === 0) {
    await server.callTool("get_login_page", {});
  }
}
const elapsedMs = performance.now() - started;

if (dispatched < ITERATIONS) {
  throw new Error(`benchmark dispatched only ${dispatched} requests`);
}

const opsPerSec = Math.round((dispatched / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: dispatched }));
