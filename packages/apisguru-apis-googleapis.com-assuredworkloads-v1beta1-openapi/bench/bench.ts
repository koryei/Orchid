/**
 * Deterministic micro-benchmark for the Assured Workloads SDK and MCP server.
 *
 * Every iteration performs one real dispatch: either an SDK endpoint call
 * (path expansion, query serialization, origin pinning, fetch, body decode) or
 * an MCP tool call (input bounding, Zod validation, handler execution). The
 * transport is an in-process fetch stub so the numbers measure our own code
 * rather than the network.
 *
 * The last line of stdout is always JSON: {"opsPerSec": N, "iterations": M}.
 */
import { AssuredWorkloadsClient } from "../src/client";
import { callTool } from "../src/mcp";

const WORKLOAD = "organizations/123/locations/us-east1/workloads/aw-1";
const VIOLATION = `${WORKLOAD}/violations/v-1`;

/** In-process transport: answers instantly with a small JSON payload. */
const stubFetch = async (input: string | URL | Request): Promise<Response> => {
  const url = String(input);
  const payload = url.includes("/violations")
    ? { violations: [{ name: VIOLATION, state: "UNRESOLVED" }] }
    : { workloads: [{ name: WORKLOAD }], nextPageToken: "" };
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new AssuredWorkloadsClient({
  fetch: stubFetch as typeof globalThis.fetch,
  accessToken: "bench-token",
  maxRetries: 0,
});

/** One SDK dispatch. */
async function sdkIteration(index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.listWorkloads({ parent: "organizations/123/locations/us-east1", pageSize: 50 });
    return;
  }
  await client.listViolations({
    parent: WORKLOAD,
    pageSize: 10,
    "interval.startTime": "2024-01-01T00:00:00Z",
  });
}

/** One MCP dispatch, including validation and handler execution. */
async function mcpIteration(): Promise<void> {
  await callTool("listWorkloads", { parent: "organizations/123/locations/us-east1" }, client);
}

async function main(): Promise<void> {
  const iterations = 10_000;
  const warmup = 200;
  for (let i = 0; i < warmup; i += 1) {
    await sdkIteration(i);
    await mcpIteration();
  }

  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await sdkIteration(i);
    if (i % 4 === 0) {
      await mcpIteration();
    }
  }
  const elapsedMs = performance.now() - started;
  const dispatches = iterations + Math.ceil(iterations / 4);
  const opsPerSec = Math.round((dispatches / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: dispatches }));
}

await main();
