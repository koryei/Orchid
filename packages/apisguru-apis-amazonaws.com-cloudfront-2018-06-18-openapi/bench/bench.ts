/**
 * Deterministic micro-benchmark for the CloudFront SDK and MCP dispatch.
 *
 * Every iteration performs a real SDK request (path filling, query building,
 * header assembly, fetch dispatch and body decoding) against an in-process
 * fetch stub, plus a real MCP tool dispatch through its Zod schema. The last
 * line printed is machine readable: {"opsPerSec": number, "iterations": number}.
 */
import { CloudFrontClient } from "../src/client";
import { callTool, findTool } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 500;

const stubFetch = (async (): Promise<Response> =>
  new Response("<Distribution><Id>EDFDVBD632BHDS5</Id></Distribution>", {
    status: 200,
    headers: { "Content-Type": "text/xml" },
  })) as unknown as typeof globalThis.fetch;

const client = new CloudFrontClient({
  baseUrl: "http://127.0.0.1:9",
  fetch: stubFetch,
  maxRetries: 0,
  headers: { Authorization: "AWS4-HMAC-SHA256 Credential=bench" },
});

const tool = findTool("GetDistribution2018_06_18");
if (tool === undefined) {
  throw new Error("benchmark requires the GetDistribution MCP tool");
}

async function dispatch(index: number): Promise<void> {
  const id = `EDFDVBD632BHDS${index % 10}`;
  const sdkResult = await client.getDistribution(id);
  if (!sdkResult.startsWith("<Distribution>")) {
    throw new Error("unexpected SDK response");
  }
  const mcpResult = await callTool("GetDistribution2018_06_18", { Id: id }, client);
  if (mcpResult !== sdkResult) {
    throw new Error("MCP dispatch diverged from the SDK");
  }
}

for (let i = 0; i < WARMUP; i += 1) {
  await dispatch(i);
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await dispatch(i);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(
  `CloudFront SDK+MCP dispatch: ${ITERATIONS} iterations in ${elapsedMs.toFixed(1)} ms`
);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
