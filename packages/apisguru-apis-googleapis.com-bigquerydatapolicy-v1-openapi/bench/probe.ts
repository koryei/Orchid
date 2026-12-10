/**
 * Focused micro-benchmark of the SDK URL resolution path.
 *
 * Exercises template compilation, resource-name encoding and the memoized
 * resolution cache in isolation from the transport, then prints JSON metrics.
 */
import { buildUrl } from "../src/client";

const iterations = 100_000;
const baseUrl = "https://bigquerydatapolicy.googleapis.com";
const name = "projects/123/locations/us/dataPolicies/policy_1";

for (let i = 0; i < 10_000; i++) {
  buildUrl(baseUrl, "/v1/{name}", { name });
}

const started = performance.now();
for (let i = 0; i < iterations; i++) {
  buildUrl(baseUrl, "/v1/{name}", { name });
}
const elapsedMs = performance.now() - started;

console.log(JSON.stringify({ opsPerSec: Math.round((iterations / elapsedMs) * 1000), iterations }));
