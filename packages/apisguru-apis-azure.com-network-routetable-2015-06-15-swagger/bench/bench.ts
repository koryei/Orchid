import { OrchidClient, type FetchLike } from "../src/client";

const ITERATIONS = 20_000;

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

const start = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  client.buildUrl(
    `/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/routeTables/table-${i % 7}`,
    { "api-version": "2015-06-15", $expand: i % 2 === 0 ? "routes" : undefined }
  );
}
const elapsedMs = performance.now() - start;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

if (url.origin !== "https://management.azure.com") {
  throw new Error(`Unexpected benchmark origin: ${url.origin}`);
}

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
