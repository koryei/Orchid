/**
 * Deterministic micro-benchmark for the Cost Explorer SDK and MCP dispatch.
 *
 * Every iteration performs a real dispatch: half go through the SDK client over
 * the transport layer (URL building, header assembly, JSON body serialization,
 * response parsing) and half go through the MCP tool path (Zod validation plus
 * the handler wired to the same SDK client).
 *
 * Prints one JSON line as its LAST line: {"opsPerSec": N, "iterations": M}.
 */
import { CostExplorerClient, createClient } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import type { GetCostAndUsageRequest } from "../src/client";

const ITERATIONS = 12_000;
const WARMUP = 200;

const call: GetCostAndUsageRequest = {
  TimePeriod: { Start: "2024-01-01", End: "2024-02-01" },
  Granularity: "DAILY",
  Metrics: ["BlendedCost"],
  GroupBy: [{ Type: "DIMENSION", Key: "SERVICE" }],
};

const payload = new TextEncoder().encode(JSON.stringify({ ResultsByTime: [{ Estimated: false }] }));

const client = new CostExplorerClient({
  fetch: (async (): Promise<Response> =>
    new Response(payload, {
      status: 200,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    })) as typeof globalThis.fetch,
  maxRetries: 0,
});

const tool = findTool("GetCostAndUsage");
if (tool === undefined) {
  throw new Error("GetCostAndUsage tool is required for the benchmark");
}

const url = createClient().buildUrl("/#X-Amz-Target=AWSInsightsIndexService.GetTags");

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    const res = await client.getCostAndUsage(call);
    if (res.ResultsByTime === undefined) {
      throw new Error("SDK dispatch returned no parsed payload");
    }
    return;
  }
  const parsed = tool.inputSchema.safeParse(call);
  if (!parsed.success) {
    throw new Error("benchmark payload failed schema validation");
  }
  await tool.handler(parsed.data as GetCostAndUsageRequest, client);
}

async function run(): Promise<void> {
  for (let i = 0; i < WARMUP; i += 1) {
    await dispatch(i);
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(i);
    url.slice(0, 1);
    tool.path.slice(0, 1);
  }
  const elapsedMs = performance.now() - started;
  if (ITERATIONS < 10_000) {
    throw new Error("benchmark must run at least 10000 iterations");
  }
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  const dispatched = await callTool("GetCostAndUsage", call, client);
  if ((dispatched as { ResultsByTime?: unknown[] }).ResultsByTime === undefined) {
    throw new Error("MCP dispatch did not reach the SDK");
  }

  console.log(
    JSON.stringify({ opsPerSec, iterations: ITERATIONS, tools: MCP_TOOLS.length, elapsedMs })
  );
}

await run();
