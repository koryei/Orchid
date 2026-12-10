import { expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type TimesTag } from "../src/client";

const ITERATIONS = 50_000;
const QUERY = "baseball";

const TAGS: TimesTag[] = [
  ["baseball", "Des", "Subject"],
  ["new york yankees", "Org", "Organization"],
];

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

test("bench: client decode pipeline throughput", async () => {
  const client = new OrchidClient({
    fetch: async () => jsonResponse(TAGS),
    maxRetries: 0,
  });
  // Warm up the URL/query pipeline and the JIT.
  for (let warm = 0; warm < 100; warm += 1) {
    client.buildUrl("/timestags", { query: QUERY, filter: "Des", max: 10 });
  }
  expect(SDK_ENDPOINTS).toHaveLength(1);

  const startedAt = performance.now();
  let decoded = 0;
  for (let i = 0; i < ITERATIONS; i += 1) {
    const url = client.buildUrl("/timestags", { query: QUERY, filter: "Des", max: 10 });
    if (url.searchParams.get("query") !== QUERY) {
      throw new Error("query parameter lost");
    }
    const tags = await client.getTimestags({ query: QUERY });
    decoded += tags.length;
  }
  const elapsedMs = performance.now() - startedAt;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  expect(decoded).toBe(ITERATIONS * TAGS.length);
  expect(opsPerSec).toBeGreaterThan(0);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
});
