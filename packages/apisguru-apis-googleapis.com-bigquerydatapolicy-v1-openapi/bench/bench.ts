/**
 * Deterministic micro-benchmark for the BigQuery Data Policy SDK transport.
 *
 * Measures URL resolution plus request dispatch through the client using an
 * in-memory fetch stub, and prints the required JSON metrics line.
 */
import { DataPolicyClient } from "../src/client";

const iterations = 20_000;
const stubFetch = async (): Promise<Response> =>
  new Response(JSON.stringify({ name: "projects/1/locations/us/dataPolicies/p" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new DataPolicyClient({
  token: "bench-token",
  fetch: stubFetch as typeof globalThis.fetch,
  maxRetries: 0,
});

const warmup = 1_000;
for (let i = 0; i < warmup; i++) {
  await client.getDataPolicy("projects/1/locations/us/dataPolicies/p");
}

const started = performance.now();
for (let i = 0; i < iterations; i++) {
  await client.getDataPolicy(`projects/1/locations/us/dataPolicies/p${i % 97}`);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
