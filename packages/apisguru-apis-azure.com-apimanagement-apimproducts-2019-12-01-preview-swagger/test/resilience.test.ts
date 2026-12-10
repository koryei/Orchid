import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { PRODUCT, PRODUCT_SCOPE } from "./fixtures";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("OrchidClient resilience", () => {
  test("aborts a hung request once the per-attempt timeout elapses", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new OrchidClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getProduct(PRODUCT_SCOPE)).rejects.toThrow("timeout");
  });

  test("retries network failures up to maxRetries then recovers", async () => {
    let attempts = 0;
    const flakyFetch: FetchLike = async () => {
      attempts += 1;
      if (attempts < 3) {
        throw new Error("network down");
      }
      return jsonResponse(PRODUCT);
    };
    const client = new OrchidClient({ fetch: flakyFetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProduct(PRODUCT_SCOPE)).resolves.toEqual(PRODUCT);
    expect(attempts).toBe(3);
  });

  test("honours a numeric Retry-After header on 502 responses", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      return attempts === 1
        ? jsonResponse({ error: { code: "BadGateway" } }, 502, { "Retry-After": "1" })
        : jsonResponse(PRODUCT);
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1 });
    const started = Date.now();
    await expect(client.getProduct(PRODUCT_SCOPE)).resolves.toEqual(PRODUCT);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(attempts).toBe(2);
  });

  test("surfaces non-JSON error bodies as text in ApiError", async () => {
    const fetchImpl: FetchLike = async () => new Response("upstream exploded", { status: 500 });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.getProduct(PRODUCT_SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });
});
