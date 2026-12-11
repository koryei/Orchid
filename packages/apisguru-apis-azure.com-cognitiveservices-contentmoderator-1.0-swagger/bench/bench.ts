import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

/**
 * Deterministic dispatch benchmark.
 *
 * Every iteration dispatches one SDK call over a local `Bun.serve` mock and
 * one MCP tool call over the same server, so the numbers reflect real
 * request building, transport, JSON parsing and MCP schema validation.
 */

const ITERATIONS = 10_000;
const CONCURRENCY = 32;
const LISTS = [
  { Id: 99083, Name: "RacyContentList" },
  { Id: 89117, Name: "AbuseContentList" },
];

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch: async (request: Request) => {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/ProcessText/DetectLanguage")) {
      await request.text();
      return Response.json({ DetectedLanguage: "eng" });
    }
    return Response.json(LISTS);
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;
const fetchImpl: FetchLike = (input, init) => fetch(input, init);
const client = new OrchidClient({ baseUrl, fetch: fetchImpl, subscriptionKey: "bench-key" });
const tool = createMcpTools(client).find((entry) => entry.name === "text_moderation_detect_language");

if (!tool) {
  throw new Error("benchmark tool missing");
}

async function dispatchSdk(): Promise<void> {
  const lists = await client.listManagementImageListsGetAll();
  if (lists.length !== LISTS.length) {
    throw new Error("unexpected SDK payload");
  }
}

async function dispatchMcp(): Promise<void> {
  const result = await tool?.handler({ text: "benchmark" });
  if (result?.isError !== undefined) {
    throw new Error("MCP dispatch failed");
  }
}

async function dispatchOne(): Promise<void> {
  await dispatchSdk();
  await dispatchMcp();
}

const started = performance.now();
for (let done = 0; done < ITERATIONS; done += CONCURRENCY) {
  const batch = Math.min(CONCURRENCY, ITERATIONS - done);
  await Promise.all(Array.from({ length: batch }, () => dispatchOne()));
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

server.stop(true);

console.log(`endpoints: ${SDK_ENDPOINTS.length}`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
