import {
  RecoveryReadinessClient,
  SDK_ENDPOINTS,
  type FetchLike,
} from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 20_000;

const okBody = JSON.stringify({ Cells: [], ReadinessChecks: [], Rules: [] });

const fetchImpl: FetchLike = async () => {
  return new Response(okBody, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new RecoveryReadinessClient({ fetch: fetchImpl, maxRetries: 0 });
const tool = createMcpTools(client).find((entry) => entry.name === "list_cells");
if (!tool) {
  throw new Error("list_cells tool missing");
}

async function sdkDispatch(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (!endpoint) {
    throw new Error("endpoint missing");
  }
  await client.listCells({ maxResults: (index % 100) + 1 });
}

async function mcpDispatch(index: number): Promise<void> {
  const result = await tool.handler({ maxResults: (index % 100) + 1 });
  if (result.isError) {
    throw new Error("mcp dispatch failed");
  }
}

async function run(): Promise<void> {
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await sdkDispatch(index);
    await mcpDispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const iterations = ITERATIONS * 2;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1_000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
