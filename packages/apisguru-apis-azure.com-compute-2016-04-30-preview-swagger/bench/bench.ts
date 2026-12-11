/**
 * Deterministic micro-benchmark for the Compute SDK + MCP dispatch path.
 *
 * Every iteration performs a real dispatch: MCP tool lookup, strict Zod
 * schema validation, SDK path/query building and transport handling against a
 * zero-latency in-memory fetch. Prints `{"opsPerSec": N, "iterations": M}`.
 */
import { ComputeClient, OPERATIONS, type FetchLike, type OperationMeta } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;
const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-bench";

const payload = new TextEncoder().encode(JSON.stringify({ value: [{ name: "vm-1", location: "westus" }] }));

const fetchImpl: FetchLike = async () => new Response(payload, { status: 200 });

function inputFor(operation: OperationMeta): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const match of operation.path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name === undefined) {
      continue;
    }
    if (name === "subscriptionId") {
      input[name] = SUBSCRIPTION;
    } else if (name === "resourceGroupName") {
      input[name] = RESOURCE_GROUP;
    } else {
      input[name] = `${name}-1`;
    }
  }
  for (const name of operation.query ?? []) {
    input[name] = name === "$top" ? 10 : "bench";
  }
  if (operation.body !== undefined) {
    input.body = { location: "westus", tags: { bench: "1" } };
  }
  return input;
}

const server = createMcpServer(new ComputeClient({ fetch: fetchImpl, token: "bench-token" }));
const cases = OPERATIONS.map((operation) => ({
  name: operation.name,
  input: inputFor(operation),
}));

async function run(): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    const warmup = cases[i % cases.length];
    if (warmup !== undefined) {
      await server.callTool(warmup.name, warmup.input);
    }
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const entry = cases[i % cases.length];
    if (entry === undefined) {
      continue;
    }
    const result = await server.callTool(entry.name, entry.input);
    if (result.isError === true) {
      throw new Error(`bench dispatch failed for ${entry.name}: ${result.content[0]?.text ?? ""}`);
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
