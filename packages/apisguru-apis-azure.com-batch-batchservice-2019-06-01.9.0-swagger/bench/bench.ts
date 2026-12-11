import { BatchClient, findEndpoint, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools, toolName } from "../src/mcp";

/**
 * Deterministic micro-benchmark for real SDK and MCP dispatch.
 *
 * Every iteration performs a genuine dispatch: URL construction, header
 * sanitisation, fetch, body parsing and (for the MCP half) Zod validation plus
 * handler invocation. The fetch implementation is a fixed in-process stub so
 * the numbers are stable across hosts.
 */

const ITERATIONS = 10_000;
const FETCH: FetchLike = async () =>
  new Response(JSON.stringify({ value: [{ id: "pool-1" }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new BatchClient({ fetch: FETCH, baseUrl: "https://acct.test" });
const tools = createMcpTools(client);
const server = createMcpServer(client);
const poolList = tools.find((tool) => tool.name === toolName("Pool_List"));
const jobGet = tools.find((tool) => tool.name === toolName("Job_Get"));

if (!poolList || !jobGet) {
  throw new Error("benchmark tools missing");
}

const started = performance.now();
let dispatched = 0;

for (let i = 0; i < ITERATIONS; i += 1) {
  const round = i % 4;
  if (round === 0) {
    await client.poolList({ filter: "state eq 'active'", maxResults: 10 });
  } else if (round === 1) {
    await poolList.handler({ filter: "state eq 'active'" });
  } else if (round === 2) {
    await jobGet.handler({ jobId: "job-1" });
  } else {
    await server.callTool("pool_list", { maxResults: 5 });
  }
  if (findEndpoint("Pool_List") === undefined) {
    throw new Error("endpoint manifest drift");
  }
  dispatched += 1;
}

const elapsedMs = Math.max(performance.now() - started, 0.001);
const opsPerSec = Math.round((dispatched / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: dispatched }));
