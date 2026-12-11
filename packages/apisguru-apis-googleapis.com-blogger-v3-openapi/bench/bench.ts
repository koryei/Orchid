/**
 * Deterministic micro-benchmark for the Blogger SDK + MCP dispatch layers.
 *
 * Every iteration performs one full SDK dispatch (URL build, header assembly,
 * response parse) and one MCP schema validation over an in-memory transport, so
 * the reported ops/sec reflects real work rather than an empty loop.
 *
 * The last line of stdout is JSON: {"opsPerSec": N, "iterations": M}.
 */
import { BloggerClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20000;

const payload = JSON.stringify({ id: "b_1", name: "Orchid", status: "LIVE" });

const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

/** Measure SDK + MCP dispatch throughput over `iterations` real dispatches. */
export async function runBench(iterations: number): Promise<{ opsPerSec: number; iterations: number }> {
  const client = new BloggerClient({ fetch: fetchImpl, accessToken: "bench-token" });
  const mcp = createMcpServer(client);
  const dispatch = async (): Promise<void> => {
    await client.blogsGet({ blogId: "b_1", maxPosts: 5 });
    const result = await mcp.callTool("blogs_get", { blogId: "b_1" });
    if (result.isError) {
      throw new Error("bench dispatch failed");
    }
  };
  for (let index = 0; index < Math.min(iterations, 500); index += 1) {
    await dispatch();
  }
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await dispatch();
  }
  const elapsedMs = Math.max(performance.now() - started, 0.001);
  return { opsPerSec: Math.round((iterations / elapsedMs) * 1000), iterations };
}

if (import.meta.main) {
  const metrics = await runBench(ITERATIONS);
  console.log(JSON.stringify(metrics));
}
