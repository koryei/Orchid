/**
 * Deterministic micro-benchmark for the CBB v3 Stats SDK + MCP dispatch path.
 *
 * Every iteration performs one real SDK dispatch (URL construction, header
 * assembly, fetch, JSON decode) against an in-process mock fetch and one real
 * MCP tool dispatch (Zod validation, handler, result envelope). The last line
 * printed is the JSON metrics object consumed by the acceptance gate.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const payload = JSON.stringify([
  { TeamID: 1, GlobalTeamID: 100, Active: true, Name: "Duke", Conference: "ACC" },
]);

const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, apiKey: "bench-key", maxRetries: 0 });
const server = createMcpServer(client);

async function run(): Promise<{ opsPerSec: number; iterations: number }> {
  // Warm up so the JIT has compiled the hot paths before timing.
  for (let i = 0; i < 200; i += 1) {
    await client.teams();
    await server.callTool("teams", { format: "JSON" });
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const teams = await client.teams();
    if (teams.length !== 1) {
      throw new Error("SDK dispatch returned an unexpected payload");
    }
    const result = await server.callTool("box_score", { gameid: String(1000 + i) });
    if (result.isError !== undefined) {
      throw new Error("MCP dispatch failed during benchmark");
    }
  }
  const elapsedMs = performance.now() - started;
  const ops = ITERATIONS * 2;
  return { opsPerSec: Math.round((ops / elapsedMs) * 1000), iterations: ITERATIONS };
}

const metrics = await run();
console.log(JSON.stringify(metrics));
