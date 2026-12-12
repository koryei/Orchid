import { EmrClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, findTool } from "../src/mcp";

/**
 * Dispatch benchmark: runs real SDK and MCP dispatches against an in-process
 * fetch stub (no sockets) and prints {"opsPerSec": N, "iterations": M}.
 */
const ITERATIONS = 12_000;
const WARMUP = 200;

function stubFetch(): typeof globalThis.fetch {
  const impl = async (input: string | URL | Request): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (!url.includes("X-Amz-Target=ElasticMapReduce.")) {
      throw new Error(`unexpected dispatch target: ${url}`);
    }
    return new Response(JSON.stringify({ Marker: "bench", Clusters: [] }), {
      status: 200,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    });
  };
  return impl as unknown as typeof globalThis.fetch;
}

const client = new EmrClient({ fetch: stubFetch(), maxRetries: 0, timeoutMs: 5_000 });

async function dispatch(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (endpoint === undefined) {
    throw new Error("SDK_ENDPOINTS is empty");
  }
  if (index % 2 === 0) {
    await client.invoke("ListClusters", { Marker: "m" }, undefined, { Marker: "m" });
    return;
  }
  const tool = findTool("ListClusters");
  if (tool === undefined || MCP_TOOLS.length === 0) {
    throw new Error("ListClusters MCP tool is missing");
  }
  await tool.handler({ Marker: "m" }, client);
}

async function main(): Promise<void> {
  for (let warm = 0; warm < WARMUP; warm += 1) {
    await dispatch(warm);
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(i);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
