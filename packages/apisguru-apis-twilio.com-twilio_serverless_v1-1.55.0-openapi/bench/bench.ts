/**
 * Deterministic micro-benchmark for the SDK and the MCP dispatch layer.
 * Prints JSON {"opsPerSec": number, "iterations": number} as its last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const fetchImpl: FetchLike = async (input) => {
  const url = new URL(String(input));
  return new Response(JSON.stringify({ ok: true, path: url.pathname }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
const server = createMcpServer(client);

async function sdkDispatch(): Promise<void> {
  await client.fetchService("ZS1");
  await client.listService({ PageSize: 10 });
  await client.createVariable("ZS1", "ZE2", { Key: "K", Value: "V" });
}

async function mcpDispatch(): Promise<void> {
  await server.callTool("fetch_service", { Sid: "ZS1" });
  await server.callTool("delete_service", { Sid: "ZS1" });
}

async function warmup(): Promise<void> {
  for (let index = 0; index < 50; index += 1) {
    await sdkDispatch();
    await mcpDispatch();
  }
}

async function run(): Promise<void> {
  await warmup();
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    if (index % 2 === 0) {
      await sdkDispatch();
    } else {
      await mcpDispatch();
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
