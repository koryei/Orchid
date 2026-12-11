/**
 * Deterministic micro-benchmark for the Amazon Fraud Detector SDK and MCP
 * dispatch paths.
 *
 * Every iteration performs one real dispatch: an SDK operation through
 * {@link FraudDetectorClient.request} (URL building, payload validation,
 * header sanitisation, fetch, JSON decoding) or an MCP tool through
 * {@link callTool} (Zod validation plus the same SDK path). The fetch used
 * here is an in-process Web Standard `Response` factory, so the benchmark
 * measures Orchid code rather than the network.
 *
 * The last line printed is JSON: {"opsPerSec": number, "iterations": number}.
 */
import { FraudDetectorClient, type FetchLike } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 20_000;
const WARMUP = 2_000;
const BASE_URL = "https://frauddetector.us-east-1.amazonaws.com";

const BODY = JSON.stringify({
  detectors: [{ detectorId: "sample_detector", eventTypeName: "sample_event" }],
  nextToken: "next",
});

const fetchImpl: FetchLike = (): Promise<Response> =>
  Promise.resolve(
    new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } })
  );

const client = new FraudDetectorClient({ baseUrl: BASE_URL, fetch: fetchImpl, maxRetries: 0 });

const sdkInput = { detectorId: "sample_detector", maxResults: 10 };
const mcpInput = { detectorId: "sample_detector", maxResults: 10 };

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.getDetectors(sdkInput);
  } else {
    await callTool("GetDetectors", mcpInput, client);
  }
}

async function run(count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    await dispatch(i);
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(`iterations: ${ITERATIONS} in ${elapsedMs.toFixed(2)} ms`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
