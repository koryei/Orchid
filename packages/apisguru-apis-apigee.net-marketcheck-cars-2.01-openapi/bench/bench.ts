/**
 * Deterministic dispatch benchmark: real SDK calls and MCP tool invocations
 * against an in-memory fetch, printing JSON metrics on the last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;
const WARMUP = 1_000;

const payload = {
  num_found: 2,
  listings: [
    { id: "1", vin: "1FTFW1EF3EKE57182", price: 21000 },
    { id: "2", vin: "1FTFW1EF3EKE57183", price: 24000 },
  ],
};

const fetchImpl: FetchLike = async () =>
  new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: fetchImpl, apiKey: "bench-key", maxRetries: 0 });
const server = createMcpServer(client);
const searchTool = server.tools.find((entry) => entry.name === "search_active_cars");
const listingTool = server.tools.find((entry) => entry.name === "get_listing");
if (!searchTool || !listingTool) {
  throw new Error("benchmark tools missing");
}

async function round(index: number): Promise<number> {
  const id = index + 1;
  const page = await client.searchActiveCars({ make: "ford", rows: 5 });
  const listing = await client.getListing(id);
  const ranked = await client.rankCar({ listing_ids: ["a", "b"] });
  const viaMcp = await searchTool.handler({ make: "honda", rows: 3 });
  const viaTool = await listingTool.handler({ id });
  const ok =
    page.num_found === 2 &&
    listing.id === "1" &&
    ranked.num_found === 2 &&
    viaMcp.isError === undefined &&
    viaTool.isError === undefined;
  return ok ? 1 : 0;
}

async function main(): Promise<void> {
  let warmed = 0;
  for (let i = 0; i < WARMUP; i += 1) {
    warmed += await round(i);
  }
  const started = performance.now();
  let completed = 0;
  for (let i = 0; i < ITERATIONS; i += 1) {
    completed += await round(i);
  }
  const elapsedMs = performance.now() - started;
  if (completed !== ITERATIONS || warmed !== WARMUP) {
    throw new Error("benchmark dispatch mismatch");
  }
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS, elapsedMs: Math.round(elapsedMs) }));
}

await main();
