/**
 * Deterministic micro-benchmark for The Racing API SDK and MCP dispatch.
 *
 * Measures real work only: URL construction with query serialisation for every
 * OpenAPI endpoint, MCP Zod schema validation for every tool, and full MCP tool
 * dispatch through a zero-latency in-memory HTTP mock. Prints one JSON line:
 * `{"opsPerSec": number, "iterations": number}`.
 */

import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const TARGET_ITERATIONS = 20_000;
const WARMUP_ITERATIONS = 500;

const jsonBody = JSON.stringify({ total: 0, limit: 25, skip: 0, query: [], search_results: [], courses: [] });

const mockFetch: FetchLike = () =>
  Promise.resolve(new Response(jsonBody, { status: 200, headers: { "Content-Type": "application/json" } }));

const client = new OrchidClient({ fetch: mockFetch, maxRetries: 0 });
const tools = createMcpTools(client);
const dispatchable = tools.filter((tool) => tool.inputSchema.safeParse({}).success);
const pathQueries = { region_codes: ["gb"], limit: 25, skip: 0 };

async function runIteration(): Promise<void> {
  for (const endpoint of SDK_ENDPOINTS) {
    client.buildUrl(endpoint.path.replace(/\{[^}]+\}/g, "id_1"), pathQueries);
  }
  for (const tool of tools) {
    tool.inputSchema.safeParse({});
  }
  for (const tool of dispatchable) {
    const result = await tool.handler({});
    if (result.isError === true) {
      throw new Error(`dispatch failed for ${tool.name}`);
    }
  }
}

async function main(): Promise<void> {
  for (let i = 0; i < WARMUP_ITERATIONS; i += 1) {
    await runIteration();
  }
  const started = performance.now();
  for (let i = 0; i < TARGET_ITERATIONS; i += 1) {
    await runIteration();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((TARGET_ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: TARGET_ITERATIONS }));
}

await main();
