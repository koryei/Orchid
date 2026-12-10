import { SchedulerClient, appendQuery, fillPath } from "../src/client";

const ITERATIONS = 20_000;
const client = new SchedulerClient({ baseUrl: "https://scheduler.us-east-1.amazonaws.com" });
const TEMPLATE = "/schedules/{Name}?groupName=default";

function workload(): void {
  for (let i = 0; i < ITERATIONS; i += 1) {
    const path = appendQuery(fillPath(TEMPLATE, { Name: `schedule-${i}` }), {
      MaxResults: 10,
      NextToken: `token-${i}`,
    });
    client.buildUrl(path);
  }
}

workload();

const start = performance.now();
workload();
const elapsedMs = performance.now() - start;

console.log(JSON.stringify({ opsPerSec: Math.round((ITERATIONS / elapsedMs) * 1000), iterations: ITERATIONS }));
