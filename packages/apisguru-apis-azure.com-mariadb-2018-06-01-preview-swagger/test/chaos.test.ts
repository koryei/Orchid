import { describe, expect, test } from "bun:test";
import { ApiError, MariaDBClient } from "../src/client";
import { reply, scriptedFetch } from "./chaos-helpers";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "testrg";
const SERVER = "mariadbtestsvc1";

describe("chaos: 429 rate limiting", () => {
  test("waits for Retry-After seconds before retrying", async () => {
    const mock = scriptedFetch([
      reply({ message: "slow down" }, 429, { "Retry-After": "0.05" }),
      reply({ value: [{ name: SERVER }] }),
    ]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const started = performance.now();
    const result = await client.listReplicas(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
    const elapsed = performance.now() - started;
    expect(result).toEqual({ value: [{ name: SERVER }] });
    expect(mock.calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("retries 429 until the retry budget is exhausted", async () => {
    const mock = scriptedFetch([
      reply({ message: "slow down" }, 429, { "Retry-After": "0" }),
      reply({ message: "slow down" }, 429, { "Retry-After": "0" }),
      reply({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }),
    ]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.listServers(SUBSCRIPTION).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(mock.calls).toHaveLength(3);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    const mock = scriptedFetch([reply({ message: "slow down" }, 429), reply({ value: [] })]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 30 });
    const started = performance.now();
    await client.listOperations();
    expect(performance.now() - started).toBeGreaterThanOrEqual(20);
    expect(mock.calls).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and then succeeds`, async () => {
      const mock = scriptedFetch([
        reply({ message: `upstream ${status}` }, status),
        reply({ name: SERVER, properties: { userVisibleState: "Ready" } }),
      ]);
      const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
      const server = await client.getServer(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
      expect(server.name).toBe(SERVER);
      expect(mock.calls).toHaveLength(2);
      expect(mock.calls[1]?.method).toBe("GET");
    });
  }

  test("surfaces the last 503 after the retry budget is spent", async () => {
    const mock = scriptedFetch([
      reply({ message: "down" }, 503),
      reply({ message: "down" }, 503),
      reply({ message: "down" }, 503),
    ]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client
      .listDatabases(SUBSCRIPTION, RESOURCE_GROUP, SERVER)
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(mock.calls).toHaveLength(3);
  });

  test("does not retry a non-retryable 400", async () => {
    const mock = scriptedFetch([reply({ error: { code: "BadRequest" } }, 400)]);
    const client = new MariaDBClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 1 });
    const error = await client
      .checkNameAvailability(SUBSCRIPTION, { name: "x" })
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ error: { code: "BadRequest" } });
    }
    expect(mock.calls).toHaveLength(1);
  });
});
