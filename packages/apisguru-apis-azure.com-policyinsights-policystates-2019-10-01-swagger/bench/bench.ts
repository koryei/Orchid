import { OrchidClient, type FetchLike } from "../src/client";

/** Deterministic in-memory transport: no timers, no real network. */
const fetchImpl: FetchLike = async () =>
  new Response('{"value":[]}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
const ITERATIONS = 1_000;

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await client.listQueryResultsForSubscription({
    subscriptionId: "fffedd8f-ffff-fffd-fffd-fffed2f84852",
    policyStatesResource: "latest",
    top: 10,
  });
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
