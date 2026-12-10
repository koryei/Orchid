import { buildUrl, type BenchResult } from "../src/client.js";

const iterations = 20_000;
const warmup = 2_000;

function run(count: number): number {
  const started = performance.now();
  for (let i = 0; i < count; i++) {
    buildUrl(
      "https://www.googleapis.com/adsensehost/v4.1",
      "/accounts/{accountId}/adclients/{adClientId}/adunits",
      { accountId: "acc-1", adClientId: "client-1" },
      { maxResults: 50, pageToken: "token", includeInactive: true }
    );
  }
  return performance.now() - started;
}

run(warmup);
const elapsedMs = run(iterations);
const result: BenchResult = {
  opsPerSec: Math.round((iterations / elapsedMs) * 1000),
  iterations,
};
console.log(JSON.stringify(result));
