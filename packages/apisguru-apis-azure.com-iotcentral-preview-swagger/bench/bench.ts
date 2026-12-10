import { IotCentralClient, type FetchLike } from "../src/client";

const ITERATIONS = 20_000;

const fetchStub: FetchLike = async () =>
  new Response(JSON.stringify({ value: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new IotCentralClient({ fetch: fetchStub, maxRetries: 0 });

async function run(): Promise<void> {
  const start = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    client.buildUrl("/devices/device-1/components/comp/telemetry/temp", {
      "api-version": "preview",
    });
  }
  const elapsedMs = performance.now() - start;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
