/**
 * Deterministic micro-benchmark: real SDK and MCP dispatch iterations against
 * an in-process fetch stub. Prints `{"opsPerSec": N, "iterations": M}` last.
 */
import { OrchidClient } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 20_000;
const JWT = "header.payload.signature";

const payload = JSON.stringify({ data: [{ modelName: "F-150" }], msg: "ok" });

const fetchStub = async (): Promise<Response> =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

async function main(): Promise<void> {
  const client = new OrchidClient({ baseUrl: "https://bench.test", fetch: fetchStub, maxRetries: 0 });
  const tools = createMcpTools(client);
  const tool = tools.find((entry) => entry.name === "get_models");
  if (!tool) {
    throw new Error("benchmark tool missing: get_models");
  }
  const input = { jwt: JWT, brandName: "Ford" };

  for (let i = 0; i < 200; i += 1) {
    await client.getModels(input);
    await tool.handler(input);
  }

  const iterations = Math.floor(ITERATIONS / 2);
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    const page = await client.getModels(input);
    if (!Array.isArray(page.data)) {
      throw new Error("unexpected SDK payload");
    }
    const result = await tool.handler(input);
    if (result.isError) {
      throw new Error("unexpected MCP error result");
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations * 2 * 1000) / Math.max(elapsedMs, 0.001));

  console.log(JSON.stringify({ opsPerSec, iterations: iterations * 2 }));
}

await main();
