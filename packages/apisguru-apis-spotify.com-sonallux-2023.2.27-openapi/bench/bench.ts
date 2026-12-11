import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

/**
 * Deterministic micro-benchmark: dispatches real SDK operations and real MCP tool handlers
 * against an in-memory fetch stub and prints `{"opsPerSec": N, "iterations": M}` as its last line.
 */

const SDK_ITERATIONS = 20_000;
const MCP_ITERATIONS = 2_000;

const payload = new TextEncoder().encode(JSON.stringify({ id: "4aawyAB9vmqN3uQ7FjRGTy", name: "Album" }));

const fetchStub: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

async function runSdk(iterations: number): Promise<void> {
  const client = new OrchidClient({ fetch: fetchStub, accessToken: "bench-token" });
  for (let i = 0; i < iterations; i += 1) {
    await client.getAnAlbum({ id: "4aawyAB9vmqN3uQ7FjRGTy", market: i % 2 === 0 ? "SE" : "US" });
  }
}

async function runMcp(iterations: number): Promise<void> {
  const tools = createMcpTools(new OrchidClient({ fetch: fetchStub, accessToken: "bench-token" }));
  const tool = tools.find((entry) => entry.name === "get_an_album");
  if (tool === undefined) {
    throw new Error("get_an_album tool missing");
  }
  for (let i = 0; i < iterations; i += 1) {
    const result = await tool.handler({ id: "4aawyAB9vmqN3uQ7FjRGTy", query: { market: "SE" } });
    if (result.isError !== undefined) {
      throw new Error("MCP dispatch failed during benchmark");
    }
  }
}

async function main(): Promise<void> {
  const iterations = SDK_ITERATIONS + MCP_ITERATIONS;
  const started = performance.now();
  await runSdk(SDK_ITERATIONS);
  await runMcp(MCP_ITERATIONS);
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
