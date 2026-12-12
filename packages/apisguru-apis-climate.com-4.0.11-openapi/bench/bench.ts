/**
 * Throughput benchmark of the request-shaping hot path.
 *
 * Every iteration performs the same work the SDK does before a request is
 * sent: interpolate a compiled route template, validate and encode the path
 * parameter, shape the headers and query, and resolve the request URL. The
 * last stdout line is the JSON metric the acceptance gate reads.
 */
import { OPS } from "../src/spec";
import { shape } from "../src/http";
import { OrchidClient } from "../src/client";

const N = 200_000;
const WARMUP = 20_000;
const ITERATIONS = N;

const row = OPS[2];
if (row === undefined) {
  throw new Error("operation table is empty");
}
const template = { f: row.f, g: row.g, k: row.k };
const FIELD_ID = "3f1a0b0e-7a1e-4a4d-9c55-1f0d2f1b7c11";
const base = "https://platform.climate.com";
const client = new OrchidClient({ baseUrl: base, accessToken: "bench-token", apiKey: "bench-key" });

function run(index: number): void {
  const { path, o } = shape(template.f, template.g, template.k, [FIELD_ID, { signal: undefined }]);
  const url = client.buildUrl(path, o.q);
  if (url.pathname.charCodeAt(1) !== 118) {
    throw new Error("bad");
  }
}

for (let index = 0; index < WARMUP; index += 1) {
  run(index);
}

const started = performance.now();
for (let index = 0; index < N; index += 1) {
  run(index);
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((N / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS, elapsedMs: Number(elapsedMs.toFixed(2)) }));
