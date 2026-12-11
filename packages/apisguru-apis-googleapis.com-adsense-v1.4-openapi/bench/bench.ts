import { AdsenseClient, fillPath } from "../src/index";

/** Deterministic micro-benchmark of path filling and URL assembly (no network). */
const client = new AdsenseClient({
  baseUrl: "https://www.googleapis.com/adsense/v1.4",
  accessToken: "bench-token",
  apiKey: "bench-key",
});

const iterations = 50000;
const startedAt = performance.now();

for (let index = 0; index < iterations; index += 1) {
  fillPath("/accounts/{accountId}/adclients/{adClientId}/adunits/{adUnitId}", {
    accountId: "pub-1",
    adClientId: `ca-${index}`,
    adUnitId: "unit-1",
  });
  client.url("GET", "/accounts/{accountId}/reports", {
    params: { accountId: "pub-1" },
    query: {
      startDate: "2024-01-01",
      endDate: "2024-01-31",
      metric: ["PAGE_VIEWS", "EARNINGS"],
      maxResults: 100,
      useTimezoneReporting: false,
    },
  });
}

const elapsedMs = performance.now() - startedAt;
const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
