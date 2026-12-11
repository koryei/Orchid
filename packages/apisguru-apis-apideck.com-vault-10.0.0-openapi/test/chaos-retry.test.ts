import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { elapsed, failure, json, mockFetch } from "./chaos-helpers";

describe("chaos: rate limiting and backoff", () => {
  test("429 with Retry-After is retried until it succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.logsAll()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(3);
  });

  test("Retry-After seconds are honoured before the next attempt", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "1" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const ms = await elapsed(() => client.logsAll());
    expect(calls).toHaveLength(2);
    expect(ms).toBeGreaterThanOrEqual(900);
  });

  test("an HTTP-date Retry-After never stalls the client", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({}, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 5, maxRetries: 1 });
    const ms = await elapsed(() => client.logsAll());
    expect(calls).toHaveLength(2);
    expect(ms).toBeLessThan(1_000);
  });

  test("a 429 without Retry-After backs off exponentially", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call <= 2 ? json({}, 429) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 10, maxRetries: 2 });
    const ms = await elapsed(() => client.logsAll());
    expect(calls).toHaveLength(3);
    expect(ms).toBeGreaterThanOrEqual(25);
  });

  test("exhausted 429 retries throw ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "quota" }, 429));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await failure(() => client.logsAll());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "quota" });
    }
    expect(calls).toHaveLength(3);
  });

  for (const status of [502, 503, 504]) {
    test(`${status} transient outage is retried then recovered`, async () => {
      const { fetch, calls } = mockFetch((_url, _init, call) =>
        call === 1 ? json({ message: "unavailable" }, status) : json({ data: [{ id: "c1" }] })
      );
      const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
      await expect(client.consumersAll()).resolves.toEqual({ data: [{ id: "c1" }] });
      expect(calls).toHaveLength(2);
    });
  }

  test("exhausted 503 retries throw ApiError with the status and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failure(() => client.consumersOne({ consumerId: "c1" }));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
      expect(error.message).toContain("HTTP 503");
    }
    expect(calls).toHaveLength(2);
  });

  test("client errors are never retried", async () => {
    for (const status of [400, 401, 404, 409, 422]) {
      const { fetch, calls } = mockFetch(() => json({ message: "nope" }, status));
      const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
      const error = await failure(() => client.connectionsAll());
      expect(error instanceof ApiError).toBe(true);
      expect(calls).toHaveLength(1);
    }
  });

  test("maxRetries is clamped so a hostile option cannot loop forever", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 0, maxRetries: 99 });
    await failure(() => client.logsAll());
    expect(calls).toHaveLength(6);
  });

  test("maxRetries: 0 disables retries entirely", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 429));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await failure(() => client.logsAll());
    expect(calls).toHaveLength(1);
  });

  test("retried attempts resend the same method, path and body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 503) : json({ data: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.connectionsUpdate({
      unifiedApi: "crm",
      serviceId: "pipedrive",
      body: { enabled: true },
    });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.url).toBe(calls[0]?.url ?? "");
    expect(calls[1]?.body).toBe('{"enabled":true}');
  });

  test("network failures are retried and then succeed", async () => {
    let attempts = 0;
    const { fetch, calls } = mockFetch(() => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("ECONNRESET");
      }
      return json({ data: [] });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.logsAll()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
    expect(attempts).toBe(2);
  });

  test("persistent network failures surface one redacted error", async () => {
    const secret = "sk_live_chaos_secret";
    const { fetch } = mockFetch(() => {
      throw new Error(`socket hang up for ${secret}`);
    });
    const client = new OrchidClient({ fetch, apiKey: secret, baseDelayMs: 1, maxRetries: 2 });
    const error = await failure(() => client.logsAll());
    const message = error instanceof Error ? error.message : "";
    expect(message).toContain("Request failed");
    expect(message.includes(secret)).toBe(false);
  });
});
