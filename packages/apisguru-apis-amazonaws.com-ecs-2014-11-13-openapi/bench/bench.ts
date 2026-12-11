/**
 * Deterministic micro-benchmark for the Amazon ECS SDK and MCP dispatch layer.
 *
 * Every iteration performs a real SDK request (URL building, header
 * sanitisation, payload inspection, JSON encoding, response parsing) and a real
 * MCP tool dispatch (Zod validation plus handler execution) against an
 * in-process fetch stub, so the numbers reflect actual work rather than an
 * empty loop.
 *
 * Prints `{"opsPerSec": number, "iterations": number}` as its last line.
 */
import { EcsClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const RESPONSE = JSON.stringify({ clusterArns: ["arn:aws:ecs:us-east-1:1:cluster/default"] });

const fetchImpl: FetchLike = async () =>
  new Response(RESPONSE, {
    status: 200,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });

const client = new EcsClient({ fetch: fetchImpl, baseUrl: "https://ecs.us-east-1.amazonaws.com" });
const mcp = createMcpServer(client);

const warmup = 500;
async function dispatch(index: number): Promise<void> {
  const payload = { cluster: "default", maxResults: (index % 100) + 1 };
  await client.listTasks(payload);
  const result = await mcp.callTool("list_tasks", payload);
  if (result.isError) {
    throw new Error("MCP dispatch failed during benchmark");
  }
}

for (let i = 0; i < warmup; i += 1) {
  await dispatch(i);
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await dispatch(i);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(`iterations=${ITERATIONS} elapsedMs=${elapsedMs.toFixed(2)}`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
