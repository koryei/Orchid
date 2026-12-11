import { IxApiClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const ITERATIONS = 20_000;

const fastFetch: FetchLike = async () =>
  new Response(JSON.stringify({ id: "IX:Account:1", state: "production" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new IxApiClient({ fetch: fastFetch, maxRetries: 0, accessToken: "bench-token" });
const tools = createMcpTools(client);

function pickTool(name: string): McpTool {
  for (const candidate of tools) {
    if (candidate.name === name) {
      return candidate;
    }
  }
  throw new Error(`tool missing from the MCP catalogue: ${name}`);
}

const tool = pickTool("accounts_read");
const counts = { sdk: 0, mcp: 0 };
const budget = performance.now() + 1_500;

async function sdkDispatch(): Promise<void> {
  let completed = 0;
  while (completed < ITERATIONS && performance.now() < budget) {
    const endpoint = SDK_ENDPOINTS[completed % SDK_ENDPOINTS.length];
    if (!endpoint) {
      throw new Error("empty endpoint manifest");
    }
    await client.requestOperation(endpoint.operationId, {
      path: { id: "IX:Account:1", assignment_id: "ra-1" },
      query: { state: "production" },
    });
    completed += 1;
  }
  counts.sdk = completed;
}

async function mcpDispatch(): Promise<void> {
  let completed = 0;
  while (completed < ITERATIONS && performance.now() < budget) {
    const result = await tool.handler({
      id: `IX:Account:${(completed % 997) + 1}`,
      query: { state: "production" },
    });
    if (result.isError) {
      throw new Error("MCP dispatch failed");
    }
    completed += 1;
  }
  counts.mcp = completed;
}

const started = performance.now();
await Promise.all([sdkDispatch(), mcpDispatch()]);
const elapsedMs = Math.max(performance.now() - started, 0.001);
const iterations = counts.sdk + counts.mcp;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(`dispatches: sdk=${counts.sdk} mcp=${counts.mcp} elapsedMs=${elapsedMs.toFixed(1)}`);
console.log(JSON.stringify({ opsPerSec, iterations }));
