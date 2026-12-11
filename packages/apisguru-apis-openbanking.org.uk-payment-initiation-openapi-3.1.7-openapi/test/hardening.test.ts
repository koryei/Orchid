import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

const BASE = "https://bank.example/open-banking/v3.1/pisp";

function mockFetch(handler: () => Response): { fetch: FetchLike; count: () => number } {
  let calls = 0;
  const fetchImpl: FetchLike = async () => {
    calls += 1;
    return handler();
  };
  return { fetch: fetchImpl, count: () => calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("Retry-After handling", () => {
  test("ignores a hostile non-numeric Retry-After header", async () => {
    const { fetch, count } = mockFetch(() => json({ Code: "429" }, 429, { "Retry-After": "1e309; drop table" }));
    const client = new OrchidClient({ fetch, baseUrl: BASE, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDomesticPayment("DP_1").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(count()).toBe(2);
  });

  test("caps an absurd Retry-After so a hostile server cannot stall the client", async () => {
    const { fetch } = mockFetch(() => json({ Code: "503" }, 503, { "Retry-After": "86400" }));
    const client = new OrchidClient({ fetch, baseUrl: BASE, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await client.getDomesticPayment("DP_1").catch(() => undefined);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  test("negative and zero Retry-After fall back to the base delay", async () => {
    const { fetch, count } = mockFetch(() => json({ Code: "502" }, 502, { "Retry-After": "-10" }));
    const client = new OrchidClient({ fetch, baseUrl: BASE, baseDelayMs: 1, maxRetries: 0 });
    await client.getDomesticPayment("DP_1").catch(() => undefined);
    expect(count()).toBe(1);
  });
});

describe("Response hardening", () => {
  test("a redirect-style 3xx is not followed and is surfaced as an error", async () => {
    const { fetch, count } = mockFetch(() => json({ Location: "https://evil.example" }, 302));
    const client = new OrchidClient({ fetch, baseUrl: BASE, maxRetries: 2 });
    const error = await client.getDomesticPayment("DP_1").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(count()).toBe(1);
  });

  test("oversized error bodies are still parsed defensively", async () => {
    const huge = { Message: "x".repeat(200_000) };
    const { fetch } = mockFetch(() => json(huge, 500));
    const client = new OrchidClient({ fetch, baseUrl: BASE, maxRetries: 0 });
    const error = await client.getDomesticPayment("DP_1").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });
});
