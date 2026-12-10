import { OrchidClient, type FetchLike } from "../src/client";

const ITERATIONS = 200_000;
const WARMUP = 20_000;
const ROUNDS = 5;

const fetchStub: FetchLike = async () =>
  new Response(JSON.stringify({ value: [{ name: "table-1" }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: fetchStub, maxRetries: 0 });
const url = client.buildUrl(
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/routeTables/table-1",
  { "api-version": "2015-06-15", $expand: "routes" }
);

if (url.origin !== "https://management.azure.com") {
  throw new Error(`Unexpected benchmark origin: ${url.origin}`);
}

function runRound(): number {
  const start = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    client.buildUrl(
      `/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/routeTables/table-${i % 7}`,
      { "api-version": "2015-06-15", $expand: i % 2 === 0 ? "routes" : undefined }
    );
  }
  const elapsedMs = performance.now() - start;
  return (ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000;
}

for (let i = 0; i < WARMUP; i += 1) {
  client.buildUrl(`/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/routeTables/warm-${i % 7}`, {
    "api-version": "2015-06-15",
    $expand: i % 2 === 0 ? "routes" : undefined,
  });
}

let best = 0;
for (let round = 0; round < ROUNDS; round += 1) {
  const ops = runRound();
  if (ops > best) {
    best = ops;
  }
}

console.log(JSON.stringify({ opsPerSec: Math.round(best), iterations: ITERATIONS }));
