import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { empty, elapsed, failure, hang, json, mockFetch, raw } from "./chaos-helpers";

describe("chaos: payload and transport edge cases", () => {
  test("malformed JSON on a 2xx response is reported as ApiError", async () => {
    const { fetch } = mockFetch(() => raw("{not-json", 200, "application/json"));
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    const error = await failure(() => client.logsAll());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON is not retried", async () => {
    const { fetch, calls } = mockFetch(() => raw("[1, 2,", 200, "application/json"));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await failure(() => client.connectionsAll());
    expect(calls).toHaveLength(1);
  });

  test("empty 204 responses resolve to undefined", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await expect(client.connectionsDelete({ unifiedApi: "crm", serviceId: "pipedrive" })).resolves
      .toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("empty 200 bodies resolve to undefined instead of throwing", async () => {
    const { fetch } = mockFetch(() => raw("", 200, "application/json"));
    const client = new OrchidClient({ fetch });
    await expect(client.logsAll()).resolves.toBeUndefined();
  });

  test("a 204 with a body still parses the JSON payload", async () => {
    const { fetch } = mockFetch(() => raw('{"ok":true}', 204, "application/json"));
    const client = new OrchidClient({ fetch });
    await expect(client.consumersDelete({ consumerId: "c1" })).resolves.toEqual({ ok: true });
  });

  test("non-JSON error bodies are kept as text on ApiError", async () => {
    const { fetch } = mockFetch(() => raw("upstream exploded", 500, "text/plain"));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await failure(() => client.logsAll());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("an empty error body yields an undefined ApiError body", async () => {
    const { fetch } = mockFetch(() => raw("", 418, "text/plain"));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await failure(() => client.logsAll());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(418);
      expect(error.body).toBeUndefined();
    }
  });

  test("a hanging request is aborted by the per-attempt timeout", async () => {
    const { fetch, calls } = mockFetch((_url, init) => hang(init));
    const client = new OrchidClient({ fetch, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    const ms = await elapsed(() => client.logsAll());
    expect(ms).toBeLessThan(1_000);
    expect(calls).toHaveLength(2);
  });

  test("a hanging request that recovers after the timeout succeeds on retry", async () => {
    const { fetch, calls } = mockFetch((_url, init, call) => (call === 1 ? hang(init) : json({ data: [] })));
    const client = new OrchidClient({ fetch, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.logsAll()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("an external AbortController cancels an in-flight request", async () => {
    const { fetch } = mockFetch((_url, init) => hang(init));
    const client = new OrchidClient({ fetch, timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = failure(() => client.logsAll({}, { signal: controller.signal }));
    setTimeout(() => controller.abort(), 10);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });

  for (const status of [429, 503]) {
    test(`an abort during ${status} backoff stops the retry loop`, async () => {
      const { fetch, calls } = mockFetch(() => json({}, status, { "Retry-After": "1" }));
      const client = new OrchidClient({ fetch, maxRetries: 3 });
      const controller = new AbortController();
      const pending = failure(() => client.logsAll({}, { signal: controller.signal }));
      setTimeout(() => controller.abort(), 20);
      await pending;
      expect(calls).toHaveLength(1);
    });
  }

  test("bounded options clamp hostile timeout and delay values", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({
      fetch,
      timeoutMs: Number.POSITIVE_INFINITY,
      baseDelayMs: -10,
      maxRetries: -1,
    });
    await expect(client.logsAll()).resolves.toEqual({ data: [] });
  });
});
