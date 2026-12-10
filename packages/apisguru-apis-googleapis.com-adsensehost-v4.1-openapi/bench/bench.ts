import { buildUrl, type BenchResult } from "../src/client.js";

const BASE_URL = "https://www.googleapis.com/adsensehost/v4.1";
const PATH_TEMPLATE = "/accounts/{accountId}/adclients/{adClientId}/adunits";
const PATH_PARAMS = { accountId: "acc-1", adClientId: "client-1" };
const QUERY = { maxResults: 50, pageToken: "token", includeInactive: true };

const MIN_ITERATIONS = 20_000;
const WARMUP_ITERATIONS = 10_000;
const MIN_DURATION_MS = 300;

function run(count: number): number {
  const started = performance.now();
  for (let i = 0; i < count; i++) {
    buildUrl(BASE_URL, PATH_TEMPLATE, PATH_PARAMS, QUERY);
  }
  return performance.now() - started;
}

run(WARMUP_ITERATIONS);

let iterations = MIN_ITERATIONS;
let elapsedMs = run(iterations);
while (elapsedMs < MIN_DURATION_MS) {
  iterations *= 2;
  elapsedMs = run(iterations);
}

const result: BenchResult = {
  opsPerSec: Math.round((iterations / elapsedMs) * 1000),
  iterations,
};
console.log(JSON.stringify(result));
