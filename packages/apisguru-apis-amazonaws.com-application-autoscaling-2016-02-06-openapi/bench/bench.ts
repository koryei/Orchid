/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Every iteration performs a real `ApplicationAutoScalingClient` request
 * (URL building, header merging, payload hardening, fetch and JSON parsing)
 * against an in-memory fetch, and every tenth iteration also dispatches a
 * real MCP tool handler including its Zod validation. The last line is JSON:
 * {"opsPerSec": N, "iterations": M}.
 */
import { ApplicationAutoScalingClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const ITERATIONS_PER_MEASUREMENT = 200;

const targetArn =
  "arn:aws:application-autoscaling:us-east-1:123456789012:scalable-target/1234abcd56ab78cd901ef1234567890ab123";

const fetchImpl: FetchLike = async () => {
  const body = JSON.stringify({ ScalableTargets: [], NextToken: "bench-token" });
  return new Response(body, { status: 200, headers: { "Content-Type": "application/x-amz-json-1.1" } });
};

const client = new ApplicationAutoScalingClient({ fetch: fetchImpl, baseUrl: "https://bench.test" });
const server = createMcpServer(client);

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

async function runChunk(start: number): Promise<void> {
  for (let i = start; i < start + ITERATIONS_PER_MEASUREMENT && i < ITERATIONS; i += 1) {
    await client.describeScalableTargets({
      ServiceNamespace: "ecs",
      MaxResults: 50,
      NextToken: `token-${i}`,
    });
    if (i % 10 === 0) {
      const result = await server.callTool("describe_scalable_targets", {
        ServiceNamespace: "ecs",
        MaxResults: 50,
      });
      if (result.isError) {
        throw new Error(`MCP dispatch failed: ${result.content[0]?.text ?? "unknown"}`);
      }
    }
    if (i % 50 === 0) {
      await client.tagResource({ ResourceARN: targetArn, Tags: { team: "core" } });
    }
  }
}

async function main(): Promise<void> {
  for (let warm = 0; warm < 2; warm += 1) {
    await runChunk(0);
  }
  const started = now();
  for (let start = 0; start < ITERATIONS; start += ITERATIONS_PER_MEASUREMENT) {
    await runChunk(start);
  }
  const elapsedMs = Math.max(now() - started, 0.001);
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
