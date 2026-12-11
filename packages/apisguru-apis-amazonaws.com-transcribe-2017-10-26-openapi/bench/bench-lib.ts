/**
 * Benchmark core: counts real SDK and MCP dispatch work per iteration.
 *
 * Each iteration sends two SDK operations through the transport (against an
 * in-process mock fetch, so no network is involved) and validates two MCP tool
 * payloads through their Zod schemas.
 */
import { TranscribeClient, type JsonObject } from "../src/client";
import { MCP_TOOLS, type McpTool } from "../src/mcp";

/** Metrics printed as the last line of `bench/bench.ts`. */
export interface BenchMetrics {
  opsPerSec: number;
  iterations: number;
}

const fetchImpl = (async (): Promise<Response> =>
  new Response('{"Vocabularies":[]}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof fetch;

const client = new TranscribeClient({ fetch: fetchImpl, maxRetries: 0, retryBaseDelayMs: 0 });

function toolNamed(name: string): McpTool {
  const found = MCP_TOOLS.find((tool) => tool.name === name);
  if (found === undefined) {
    throw new Error(`Benchmark requires the ${name} tool`);
  }
  return found;
}

const GET_VOCAB_TOOL = toolNamed("GetVocabulary");
const LIST_TOOL = toolNamed("ListVocabularies");

const PAYLOAD = { VocabularyName: "bench-vocab" };
const LIST_PAYLOAD: JsonObject = { MaxResults: 5, NextToken: "token", StateEquals: "READY" };

/** One unit of dispatch work: 2 SDK calls and 2 MCP schema validations. */
async function dispatch(): Promise<void> {
  await client.getVocabulary(PAYLOAD);
  await client.listVocabularies(LIST_PAYLOAD);
  GET_VOCAB_TOOL.inputSchema.parse(PAYLOAD);
  LIST_TOOL.inputSchema.parse(LIST_PAYLOAD);
}

/** Runs `iterations` dispatches and reports throughput. */
export async function runBench(iterations: number): Promise<BenchMetrics> {
  await dispatch();
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await dispatch();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = elapsedMs > 0 ? Math.round((iterations / elapsedMs) * 1000) : iterations * 1000;
  return { opsPerSec, iterations };
}
