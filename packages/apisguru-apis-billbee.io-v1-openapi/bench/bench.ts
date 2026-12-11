/**
 * Deterministic micro-benchmark for SDK and MCP dispatch.
 *
 * Every iteration performs one real SDK method dispatch and one real MCP tool
 * dispatch through the generated route table, the Zod input schema and the
 * handler wiring. The transport is an in-process fetch stub, so the numbers
 * measure Orchid's own dispatch overhead rather than network latency.
 */
import { BillbeeClient } from "../src/client";
import { callMcpTool } from "../src/mcp";

/** Dispatches per measured round. */
const ITERATIONS = 10_000;
/** Rounds used to warm the JIT before measuring. */
const WARMUP = 500;

const payload = JSON.stringify({ Data: [{ Id: 1, Title: "bench" }], Paging: { Page: 1 } });

const fetchStub = async (): Promise<Response> =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new BillbeeClient({
  baseUrl: "https://bench.billbee.io",
  apiKey: "bench-key",
  fetch: fetchStub as unknown as typeof globalThis.fetch,
  maxRetries: 0,
});

const mcpArgs = { id: 42, page: 1, pageSize: 10 } as const;

async function round(count: number): Promise<number> {
  let dispatches = 0;
  for (let i = 0; i < count; i++) {
    await client.orderApiGet({ pathParams: { id: i }, query: { articleTitleSource: 1 } });
    dispatches += 1;
    await callMcpTool("customer_get_customer_addresses", mcpArgs, client);
    dispatches += 1;
  }
  return dispatches;
}

await round(WARMUP);

const started = performance.now();
const iterations = await round(ITERATIONS);
const elapsedMs = performance.now() - started;

const opsPerSec = elapsedMs > 0 ? Math.round((iterations / elapsedMs) * 1000) : 0;

console.log(JSON.stringify({ opsPerSec, iterations, elapsedMs: Number(elapsedMs.toFixed(2)) }));
