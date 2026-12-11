/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Every iteration performs one real SDK request and one real MCP tool
 * dispatch against an in-process transport, so the number reported is the
 * throughput of the whole pipeline (URL resolution, payload sanitization,
 * Zod validation, JSON encoding and response parsing), not a micro-benchmark
 * of a single helper. The last stdout line is JSON: {"opsPerSec": N, "iterations": M}.
 */
import { TerminalApiClient, type PaymentRequest } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 500;

const saleTransactionID = { TransactionID: "T1", TimeStamp: "2024-01-01T00:00:00.000Z" };

const paymentInput: PaymentRequest = {
  SaleData: { SaleTransactionID: saleTransactionID },
  PaymentTransaction: { AmountsReq: { Currency: "EUR", RequestedAmount: 1 } },
};

const responseBody = JSON.stringify({
  Response: { Result: "Success" },
  SaleData: { SaleTransactionID: saleTransactionID },
  POIData: { POITransactionID: saleTransactionID },
});

/** Minimal in-process transport: a fixed JSON answer, no sockets. */
const fetchImpl = (async (): Promise<Response> =>
  new Response(responseBody, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

const client = new TerminalApiClient({ fetch: fetchImpl, maxRetries: 0 });

async function dispatch(): Promise<void> {
  await client.payment(paymentInput);
  await callTool("payment", paymentInput, client);
}

async function run(iterations: number): Promise<void> {
  for (let i = 0; i < iterations; i += 1) {
    await dispatch();
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
