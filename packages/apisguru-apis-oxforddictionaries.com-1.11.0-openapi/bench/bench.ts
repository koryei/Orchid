import { OxfordDictionariesClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

/**
 * Deterministic micro-benchmark: real SDK dispatch (URL building, header
 * assembly, response parsing, retry bookkeeping) plus real MCP tool dispatch
 * (Zod validation, handler wiring) against an in-process fetch, so the numbers
 * do not depend on the network.
 */

const ITERATIONS = 20_000;

const payload = {
  metadata: { provider: "Oxford University Press" },
  results: [
    {
      id: "ace",
      language: "en",
      word: "ace",
      lexicalEntries: [{ language: "en", lexicalCategory: "Noun", text: "ace" }],
    },
  ],
};

const fetchImpl: FetchLike = async () =>
  new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OxfordDictionariesClient({
  fetch: fetchImpl,
  baseUrl: "https://bench.local/api/v1",
  appId: "bench-id",
  appKey: "bench-key",
  maxRetries: 0,
});
const server = createMcpServer(client);

const sdkDispatch = async (): Promise<void> => {
  await client.getEntry("en", "ace");
};

const mcpDispatch = async (): Promise<void> => {
  const result = await server.callTool("get_entry", { sourceLang: "en", wordId: "ace" });
  if (result.isError) {
    throw new Error(result.content[0]?.text ?? "mcp dispatch failed");
  }
};

async function measure(work: () => Promise<void>, iterations: number): Promise<number> {
  const start = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await work();
  }
  const elapsedMs = performance.now() - start;
  return Math.round((iterations / elapsedMs) * 1000);
}

const sdkOps = await measure(sdkDispatch, ITERATIONS);
const mcpOps = await measure(mcpDispatch, ITERATIONS);

console.log(`sdk dispatch: ${sdkOps} ops/sec over ${ITERATIONS} iterations`);
console.log(`mcp dispatch: ${mcpOps} ops/sec over ${ITERATIONS} iterations`);
console.log(JSON.stringify({ opsPerSec: sdkOps + mcpOps, iterations: ITERATIONS * 2 }));
