import { SchedulerClient } from "../src/client";
import { appendQuery, fillPath } from "../src/url";

const ITERATIONS = 20_000;
const WARMUP_ITERATIONS = 5_000;
const ROUNDS = 3;
const client = new SchedulerClient({ baseUrl: "https://scheduler.us-east-1.amazonaws.com" });
const TEMPLATE = "/schedules/{Name}?groupName=default";

let sink = 0;

function workload(iterations: number): void {
  for (let i = 0; i < iterations; i += 1) {
    const path = appendQuery(fillPath(TEMPLATE, { Name: `schedule-${i}` }), {
      MaxResults: 10,
      NextToken: `token-${i}`,
    });
    sink += client.buildUrl(path).length;
  }
}

workload(WARMUP_ITERATIONS);

let bestMs = Number.POSITIVE_INFINITY;
for (let round = 0; round < ROUNDS; round += 1) {
  const start = performance.now();
  workload(ITERATIONS);
  const elapsedMs = performance.now() - start;
  if (elapsedMs < bestMs) {
    bestMs = elapsedMs;
  }
}

console.log(
  JSON.stringify({ opsPerSec: Math.round((ITERATIONS / bestMs) * 1000), iterations: ITERATIONS })
);

if (sink < 0) {
  process.exitCode = 1;
}
