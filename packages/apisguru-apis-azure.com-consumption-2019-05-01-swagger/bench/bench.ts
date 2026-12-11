#!/usr/bin/env bun
/**
 * Deterministic micro-benchmark for the Consumption SDK + MCP dispatch.
 *
 * Runs at least 10,000 real dispatches and prints, as its last line,
 * `{"opsPerSec": N, "iterations": M}`.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;

const PAYLOAD = {
  value: [
    {
      id: "/subscriptions/sub/providers/Microsoft.Consumption/usageDetails/usageDetails_Id1",
      name: "usageDetails_Id1",
      type: "Microsoft.Consumption/usageDetails",
      properties: { cost: 0.000342, consumedService: "Microsoft.Storage", quantity: 0.8234 },
    },
  ],
};

const fastFetch: FetchLike = async () =>
  new Response(JSON.stringify(PAYLOAD), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: fastFetch, maxRetries: 0 });
const mcp = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (endpoint === undefined) {
    throw new Error("empty endpoint table");
  }
  switch (index % 4) {
    case 3: {
      const result = await mcp.callTool("usage_details_list", { scope: "subscriptions/sub" });
      if (result.isError === true) {
        throw new Error("MCP dispatch failed");
      }
      return;
    }
    case 2:
      await client.tagsGet({ scope: "subscriptions/sub" });
      return;
    case 1:
      await client.usageDetailsList({ scope: "subscriptions/sub", top: 5 });
      return;
    default:
      await client.operationsList();
  }
}

async function main(): Promise<void> {
  // Warm-up keeps the measurement free of first-call JIT cost.
  for (let i = 0; i < 500; i += 1) {
    await dispatch(i);
  }
  const started = Bun.nanoseconds();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(i);
  }
  const elapsedMs = (Bun.nanoseconds() - started) / 1_000_000;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
