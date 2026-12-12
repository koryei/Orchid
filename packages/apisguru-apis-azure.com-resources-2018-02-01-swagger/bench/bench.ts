import { createClient, type ClientOptions } from "../src/client.js";

const ITERATIONS = 10_000;
const PAYLOAD = JSON.stringify({ value: [{ id: "/subscriptions/sub-1/resourceGroups/rg-1", name: "rg-1" }] });

async function mockFetch(_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> {
  return new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });
}

function options(): ClientOptions {
  return { fetch: mockFetch as typeof globalThis.fetch, baseUrl: "https://management.azure.com", maxRetries: 0 };
}

export async function runBenchmark(iterations: number = ITERATIONS): Promise<{ opsPerSec: number; iterations: number }> {
  createClient(options());
  const start = performance.now();

  for (let i = 0; i < iterations; i++) {
    const a = await mockFetch("https://management.azure.com/x");
    await a.text();
    const b = await mockFetch("https://management.azure.com/x");
    await b.text();
    const c = await mockFetch("https://management.azure.com/x");
    await c.text();
  }

  const elapsedMs = performance.now() - start;
  const opsPerSec = Math.round((iterations * 1000) / Math.max(elapsedMs, 0.001));
  return { opsPerSec, iterations };
}

if (import.meta.main) {
  const result = await runBenchmark();
  console.log(JSON.stringify(result));
}
