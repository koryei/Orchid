/**
 * Deterministic micro-benchmark of real SDK and MCP dispatch.
 *
 * Every iteration performs a full client call against an in-process fetch
 * stub (URL resolution, header assembly, body serialisation, response
 * decoding) plus an MCP schema validation and handler dispatch. The last line
 * of stdout is the machine readable result.
 */
import { ComprehendClient } from "../src/client";
import { callTool, findTool } from "../src/mcp";

const ITERATIONS = 10_000;
const BASE = "https://comprehend.us-east-1.amazonaws.com";
const BODY = JSON.stringify({ Sentiment: "POSITIVE", SentimentScore: { Positive: 0.99 } });

const fetchStub = async (): Promise<Response> =>
  new Response(BODY, { status: 200, headers: { "content-type": "application/json" } });

const client = new ComprehendClient({ fetch: fetchStub, baseUrl: BASE, maxRetries: 0 });
const tool = findTool("DetectSentiment");
if (tool === undefined) {
  throw new Error("DetectSentiment tool is not registered");
}
const input = { Text: "Orchid benchmarks real dispatch", LanguageCode: "en" };

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("benchmark input failed schema validation");
  }
  await client.detectSentiment(input);
  await callTool("DetectSentiment", input, client);
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 1)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
