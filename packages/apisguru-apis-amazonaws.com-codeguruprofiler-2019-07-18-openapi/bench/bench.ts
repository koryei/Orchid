/**
 * Deterministic micro-benchmark for the CodeGuru Profiler SDK and MCP server.
 *
 * Runs at least 10000 real dispatches (SDK request build + transport against a
 * local in-process fetch, and MCP tool validation + handler dispatch) and
 * prints, as its last line, JSON `{"opsPerSec": number, "iterations": number}`.
 */
import { CodeGuruProfilerClient } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const ITERATIONS = 10_000;
const GROUP = "bench-profiling-group";

/** In-process fetch that answers every request with a small JSON document. */
const fetchStub = async (): Promise<Response> =>
  new Response(JSON.stringify({ profilingGroup: { name: GROUP }, profilingGroupNames: [GROUP] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

async function runIterations(client: CodeGuruProfilerClient, iterations: number): Promise<void> {
  const tool = MCP_TOOLS[0];
  if (tool === undefined) {
    throw new Error("no MCP tools registered");
  }
  for (let i = 0; i < iterations; i += 1) {
    await client.describeProfilingGroup(GROUP);
    await tool.handler({ profilingGroupName: GROUP, channels: [{ eventPublishers: ["AnomalyDetection"], uri: "arn:aws:sns:us-east-1:1:topic" }] }, client);
    client.buildUrl("/profilingGroups/{profilingGroupName}/profileTimes", { profilingGroupName: GROUP }, {
      period: "PT5M",
      maxResults: 100,
    });
  }
}

async function main(): Promise<void> {
  const client = new CodeGuruProfilerClient({
    baseUrl: "https://codeguru-profiler.us-east-1.amazonaws.com",
    fetch: fetchStub as unknown as typeof globalThis.fetch,
    maxRetries: 0,
  });

  await runIterations(client, 50);

  const started = performance.now();
  await runIterations(client, ITERATIONS);
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

  console.log(`iterations: ${ITERATIONS}`);
  console.log(`elapsedMs: ${elapsedMs.toFixed(2)}`);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
