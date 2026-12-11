import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type Group } from "../src/client";
import { startMockServer, type MockServer } from "./support/mock-server";

const server: MockServer = startMockServer();

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function group(groupkey: number): Group {
  return { groupkey, groupName: "Support", parentKey: 1, status: "active", numOrganizers: 1 };
}

interface ClientTuning {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  fetch?: FetchLike;
}

function client(tuning: ClientTuning = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: `${server.origin}/G2M/rest`,
    maxRetries: tuning.maxRetries ?? 2,
    baseDelayMs: tuning.baseDelayMs ?? 1,
    timeoutMs: tuning.timeoutMs ?? 2000,
    fetch: tuning.fetch,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("retries after a 429 with Retry-After and then succeeds", async () => {
    server.enqueue(
      { status: 429, body: '{"message":"slow down"}', headers: { "Retry-After": "0.02" } },
      { status: 200, body: "[]" }
    );
    await expect(client().getUpcomingMeetings()).resolves.toEqual([]);
    expect(server.requests).toHaveLength(2);
    expect(server.requests[0]?.path).toBe("/G2M/rest/upcomingMeetings");
  });

  test("honours the Retry-After header instead of the base backoff", async () => {
    server.enqueue(
      { status: 429, body: '{"message":"slow down"}', headers: { "Retry-After": "0.06" } },
      { status: 200, body: "[]" }
    );
    const started = performance.now();
    await client({ baseDelayMs: 1 }).getGroups();
    expect(performance.now() - started).toBeGreaterThanOrEqual(50);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    server.enqueue({ status: 429, body: '{"message":"slow down"}' }, { status: 200, body: "[]" });
    const started = performance.now();
    await client({ baseDelayMs: 40 }).getGroups();
    expect(performance.now() - started).toBeGreaterThanOrEqual(30);
  });

  test("exhausted 429 retries surface an ApiError with the parsed body", async () => {
    server.setHandler(() => ({
      status: 429,
      body: '{"message":"quota exceeded"}',
      headers: { "Retry-After": "0.01" },
    }));
    const error: unknown = await client({ maxRetries: 2 }).getGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "quota exceeded" });
    }
    expect(server.requests).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("recovers from a single 502", async () => {
    server.enqueue({ status: 502, body: "bad gateway" }, { status: 200, body: "[]" });
    await expect(client().getGroups()).resolves.toEqual([]);
    expect(server.requests).toHaveLength(2);
  });

  test("recovers from a single 503", async () => {
    server.enqueue({ status: 503, body: "unavailable" }, { status: 200, body: "[]" });
    await expect(client().getGroups()).resolves.toEqual([]);
    expect(server.requests).toHaveLength(2);
  });

  test("recovers from a single 504", async () => {
    server.enqueue({ status: 504, body: "gateway timeout" }, { status: 200, body: "[]" });
    await expect(client().getGroups()).resolves.toEqual([]);
    expect(server.requests).toHaveLength(2);
  });

  test("survives a 502, 503, 504 outage sequence before recovering", async () => {
    server.enqueue(
      { status: 502, body: "bad gateway" },
      { status: 503, body: "unavailable" },
      { status: 504, body: "gateway timeout" },
      { status: 200, body: JSON.stringify([group(1)]) }
    );
    await expect(client({ maxRetries: 3 }).getGroups()).resolves.toEqual([group(1)]);
    expect(server.requests).toHaveLength(4);
  });

  test("exhausted 503 retries surface the final status", async () => {
    server.setHandler(() => ({ status: 503, body: '{"message":"down"}' }));
    const error: unknown = await client({ maxRetries: 1 }).getGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: non-retryable responses", () => {
  test("404 is not retried", async () => {
    server.enqueue({ status: 404, body: '{"message":"missing"}' });
    await expect(client({ maxRetries: 3 }).getGroups()).rejects.toThrow("HTTP 404");
    expect(server.requests).toHaveLength(1);
  });

  test("500 is not retried (only 429/502/503/504 are transient)", async () => {
    server.enqueue({ status: 500, body: '{"message":"boom"}' });
    await expect(client({ maxRetries: 3 }).getGroups()).rejects.toThrow("HTTP 500");
    expect(server.requests).toHaveLength(1);
  });

  test("403 with a JSON body keeps the body on the ApiError", async () => {
    server.enqueue({ status: 403, body: '{"message":"forbidden"}' });
    const error: unknown = await client().getGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ message: "forbidden" });
    }
  });
});

describe("chaos: network failures", () => {
  test("retries a dropped connection and then succeeds", async () => {
    let attempts = 0;
    const flaky: FetchLike = async (input, init) => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("socket hang up");
      }
      return fetch(input, init);
    };
    server.enqueue({ status: 200, body: "[]" });
    await expect(client({ fetch: flaky }).getGroups()).resolves.toEqual([]);
    expect(attempts).toBe(2);
  });

  test("exhausted network retries rethrow the last transport error", async () => {
    let attempts = 0;
    const broken: FetchLike = async () => {
      attempts += 1;
      throw new Error(`connect ECONNRESET ${attempts}`);
    };
    await expect(client({ fetch: broken, maxRetries: 2 }).getGroups()).rejects.toThrow("ECONNRESET 3");
    expect(attempts).toBe(3);
  });
});
