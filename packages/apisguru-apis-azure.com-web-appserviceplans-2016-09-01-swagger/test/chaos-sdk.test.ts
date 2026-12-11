import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import {
  FARM_PARAMS,
  PLAN,
  empty,
  hang,
  json,
  malformedJson,
  networkFailure,
  outage,
  rateLimited,
  createMock,
} from "./chaos-helpers";

const FAST = { baseDelayMs: 1, timeoutMs: 200 };

describe("chaos: 429 rate limiting", () => {
  test("Retry-After seconds are honoured before the retry", async () => {
    const mock = createMock([() => rateLimited("0.05"), () => json(PLAN)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    await expect(client.get(FARM_PARAMS)).resolves.toEqual(PLAN);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
    expect(mock.calls).toHaveLength(2);
  });

  test("Retry-After is capped so a hostile header cannot stall the client", async () => {
    const mock = createMock([() => rateLimited("86400"), () => json(PLAN)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    await expect(client.get(FARM_PARAMS)).resolves.toEqual(PLAN);
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(mock.calls).toHaveLength(2);
  });

  test("exhausted 429 retries surface ApiError with the last payload", async () => {
    const mock = createMock([() => rateLimited("0")]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.get(FARM_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: 429, message: "rate limited" });
    }
    expect(mock.calls).toHaveLength(3);
  });

  test("a non-numeric Retry-After falls back to exponential backoff", async () => {
    const mock = createMock([
      () => json({ message: "wait" }, 429, { "Retry-After": "Wednesday" }),
      () => json(PLAN),
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.get(FARM_PARAMS)).resolves.toEqual(PLAN);
    expect(mock.calls).toHaveLength(2);
  });
});

describe("chaos: transient outages", () => {
  test("502, 503 and 504 retry in order and then succeed", async () => {
    const mock = createMock([() => outage(502), () => outage(503), () => outage(504), () => json(PLAN)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.get(FARM_PARAMS)).resolves.toEqual(PLAN);
    expect(mock.calls).toHaveLength(4);
  });

  test("a persistent 503 stops after maxRetries and reports the status", async () => {
    const mock = createMock([() => outage(503)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.list({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(mock.calls).toHaveLength(3);
  });

  test("network failures retry and then succeed", async () => {
    const mock = createMock([networkFailure, () => json(PLAN)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.get(FARM_PARAMS)).resolves.toEqual(PLAN);
    expect(mock.calls).toHaveLength(2);
  });

  test("a network failure after every retry rejects with the original error", async () => {
    const mock = createMock([networkFailure]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.get(FARM_PARAMS)).rejects.toThrow("fetch failed");
    expect(mock.calls).toHaveLength(2);
  });

  test("retryable 500-class bodies are preserved on the ApiError", async () => {
    const mock = createMock([() => outage(502)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0, baseDelayMs: 1 });
    const error = await client.get(FARM_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ code: 502, message: "transient outage" });
    }
    expect(mock.calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging upstream is aborted by timeoutMs", async () => {
    const mock = createMock([hang, hang]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0, timeoutMs: 30 });
    const started = Date.now();
    await expect(client.get(FARM_PARAMS)).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(mock.calls).toHaveLength(1);
  });

  test("a timeout is retried while attempts remain", async () => {
    const mock = createMock([hang, () => json(PLAN)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 1, timeoutMs: 30, baseDelayMs: 1 });
    await expect(client.get(FARM_PARAMS)).resolves.toEqual(PLAN);
    expect(mock.calls).toHaveLength(2);
  });

  test("an already-aborted caller signal stops the request", async () => {
    const mock = createMock([() => json(PLAN)]);
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.get(FARM_PARAMS, { signal: controller.signal })).rejects.toThrow();
  });

  test("a caller abort during a hang propagates", async () => {
    const mock = createMock([hang]);
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0, timeoutMs: 5_000 });
    const pending = client.get(FARM_PARAMS, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow();
  });
});

describe("chaos: payload edge cases", () => {
  test("an empty 204 response resolves to undefined", async () => {
    const mock = createMock([() => empty(204)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.delete(FARM_PARAMS)).resolves.toBeUndefined();
  });

  test("an empty 200 body on a POST resolves to undefined", async () => {
    const mock = createMock([() => new Response(null, { status: 200 })]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.restartWebApps(FARM_PARAMS)).resolves.toBeUndefined();
  });

  test("truncated JSON on a 2xx response is rejected", async () => {
    const mock = createMock([() => malformedJson()]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.get(FARM_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response is kept as text", async () => {
    const mock = createMock([() => new Response("{broken", { status: 400 })]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    const error = await client.get(FARM_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("{broken");
    }
  });

  test("a JSON null body is preserved instead of becoming undefined", async () => {
    const mock = createMock([() => json(null)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.get(FARM_PARAMS)).resolves.toBeNull();
  });

  test("first-error wins: a 400 is not retried even when later attempts would succeed", async () => {
    const mock = createMock([() => json({ message: "bad" }, 400), () => json(PLAN)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 1 });
    const error = await client.get(FARM_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(mock.calls).toHaveLength(1);
  });

  test("the request body is re-sent identically on every retry", async () => {
    const mock = createMock([() => outage(503), () => outage(503), () => json(PLAN)]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    await client.createOrUpdate({ ...FARM_PARAMS, body: PLAN });
    expect(mock.calls).toHaveLength(3);
    const bodies = mock.calls.map((call) => call.body);
    expect(new Set(bodies).size).toBe(1);
    expect(bodies[0]).toBe(JSON.stringify(PLAN));
  });
});
