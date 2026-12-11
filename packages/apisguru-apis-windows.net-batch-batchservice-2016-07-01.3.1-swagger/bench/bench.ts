/**
 * Deterministic micro-benchmark for SDK and MCP dispatch.
 *
 * Every iteration performs a real SDK dispatch (URL building, header
 * assembly, fetch, JSON decoding) and a token resolve; every tenth iteration
 * also runs a full MCP tool call (Zod validation plus handler). The last line
 * printed is the machine readable summary:
 *
 * `{"opsPerSec": number, "iterations": number}`
 */
import { BatchClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { TokenSource } from "../src/oauth";

const ITERATIONS = 10_000;

const fetchImpl = async (): Promise<Response> =>
  new Response('{"id":"job-1","state":"active","value":[]}', {
    headers: { "Content-Type": "application/json" },
  });

const client = new BatchClient({ fetch: fetchImpl, accessToken: "bench-token" });
const server = createMcpServer(client);
const tokens = new TokenSource({ refresh: () => "rotated-token" });

async function dispatch(): Promise<void> {
  for (let index = 0; index < ITERATIONS; index += 1) {
    const job = await client.jobGet(`job-${index % 100}`);
    if (job === undefined) {
      throw new Error("bench: SDK dispatch returned no payload");
    }
    await tokens.resolve();
    if (index % 10 === 0) {
      const result = await server.callTool("pool_list", { maxResults: 5 });
      if (result.isError) {
        throw new Error("bench: MCP dispatch failed");
      }
    }
  }
}

const started = performance.now();
await dispatch();
const elapsed = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsed) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
