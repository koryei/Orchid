/**
 * Deterministic micro-benchmark: dispatches real SDK methods and MCP tool
 * handlers against an in-process fetch stub and prints JSON metrics.
 */
import { createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const fetchStub: FetchLike = async () =>
  new Response(JSON.stringify({ api_version: "4.0", service_status: "available", id: "bench-1" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = createClient({ fetch: fetchStub, apiKey: "bench-key", apiSecret: "bench-secret", maxRetries: 0 });
const mcp = createMcpServer(client);

const statusTool = mcp.tools.find((tool) => tool.name === "get_status");
if (!statusTool) {
  throw new Error("get_status tool missing from the MCP catalogue");
}

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.getStatus();
  } else {
    await statusTool.handler({ contentType: index % 4 === 1 ? "xml" : "json" });
  }
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatch(index);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
