import { buildUrl } from "../src/client.js";

const ITERATIONS = 20_000;

function measure(): number {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    buildUrl(
      "https://rest.ably.io",
      "/channels/{channel_id}/messages",
      { channel_id: `channel-${i}` },
      { limit: 100, direction: "backwards" }
    );
  }
  return performance.now() - started;
}

const elapsedMs = measure();
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
