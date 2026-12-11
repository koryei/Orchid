/**
 * Deterministic micro-benchmark for the CloudFront SDK and MCP dispatch.
 *
 * Runs at least 10000 real dispatches through the SDK transport (mock fetch,
 * no sockets) and through the MCP tool handlers, then prints the measured
 * throughput as JSON on the last line.
 */
import { CloudFrontClient, type JsonObject } from "../src/client";
import { callTool, findTool } from "../src/mcp";

const ITERATIONS = 10_000;

const RESPONSE_BODY = JSON.stringify({ Distribution: { Id: "EDFDVBD632BHDS5", Status: "Deployed" } });

async function mockFetchImpl(): Promise<Response> {
  return new Response(RESPONSE_BODY, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

const mockFetch = mockFetchImpl as unknown as typeof globalThis.fetch;

async function benchSdk(client: CloudFrontClient): Promise<number> {
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    const result = await client.getDistribution({ Id: `D${String(index)}` });
    if ((result.Distribution as JsonObject | undefined)?.Id !== "EDFDVBD632BHDS5") {
      throw new Error("unexpected SDK response");
    }
  }
  return performance.now() - started;
}

async function benchMcp(client: CloudFrontClient): Promise<number> {
  const tool = findTool("GetDistribution2019_03_26");
  if (tool === undefined) throw new Error("benchmark tool is missing");
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    const parsed = tool.inputSchema.safeParse({ Id: `D${String(index)}` });
    if (!parsed.success) throw new Error("benchmark input was rejected");
    const result = (await callTool(
      "GetDistribution2019_03_26",
      { Id: `D${String(index)}` },
      client
    )) as JsonObject;
    if ((result.Distribution as JsonObject | undefined)?.Id !== "EDFDVBD632BHDS5") {
      throw new Error("unexpected MCP response");
    }
  }
  return performance.now() - started;
}

const client = new CloudFrontClient({ fetch: mockFetch, maxRetries: 0 });

const sdkMs = await benchSdk(client);
const mcpMs = await benchMcp(client);

const totalIterations = ITERATIONS * 2;
const totalMs = sdkMs + mcpMs;
const opsPerSec = Math.round((totalIterations / totalMs) * 1000);

console.log(`sdk   ${String(ITERATIONS)} dispatches in ${sdkMs.toFixed(1)}ms`);
console.log(`mcp   ${String(ITERATIONS)} dispatches in ${mcpMs.toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: totalIterations }));
