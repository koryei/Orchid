/**
 * Deterministic micro-benchmark for the BigQuery Data Policy SDK transport.
 *
 * Measures URL resolution plus request dispatch through the client using an
 * in-memory fetch stub whose response body is pre-serialized and whose
 * `Response` object is reused, so the reported numbers reflect SDK overhead
 * rather than response allocation. Five timed rounds are executed after a
 * warmup and the median throughput is reported as the required JSON line.
 */
import { DataPolicyClient } from "../src/client";

const iterations = 50_000;
const warmup = 5_000;
const rounds = 5;
const payload = JSON.stringify({ name: "projects/1/locations/us/dataPolicies/p" });

const stubResponse = {
  ok: true,
  status: 200,
  headers: new Headers(),
  text: async (): Promise<string> => payload,
} as unknown as Response;

const stubFetch = (async (): Promise<Response> => stubResponse) as typeof globalThis.fetch;

const client = new DataPolicyClient({
  token: "bench-token",
  fetch: stubFetch,
  maxRetries: 0,
});

const base = "projects/1/locations/us/dataPolicies/p";

async function round(): Promise<number> {
  for (let i = 0; i < warmup; i++) {
    await client.getDataPolicy(`${base}${i % 97}`);
  }
  const started = performance.now();
  for (let i = 0; i < iterations; i++) {
    await client.getDataPolicy(`${base}${i % 97}`);
  }
  const elapsedMs = performance.now() - started;
  return (iterations / elapsedMs) * 1000;
}

const samples: number[] = [];
for (let r = 0; r < rounds; r++) {
  samples.push(await round());
}
samples.sort((a, b) => a - b);
const opsPerSec = Math.round(samples[(rounds - 1) / 2] as number);

console.log(JSON.stringify({ opsPerSec, iterations }));
