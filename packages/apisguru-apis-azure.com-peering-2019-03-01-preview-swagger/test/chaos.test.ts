import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, type Peering } from "../src/client";
import {
  PEERING_NAME,
  RESOURCE_GROUP,
  clientFor,
  closeAll,
  json,
  mock,
  waitFor,
} from "./mock-server";

afterAll(() => {
  closeAll();
});

const peering: Peering = {
  name: PEERING_NAME,
  kind: "Exchange",
  location: "eastus",
  sku: { family: "Exchange", name: "Basic_Exchange_Free", size: "Free", tier: "Basic" },
};

describe("chaos: rate limits and Retry-After backoff", () => {
  test("429 with Retry-After retries and then succeeds", async () => {
    const server = await mock((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const started = Date.now();
    const result = await clientFor(server).operationsList();
    expect(result).toEqual({ value: [] });
    expect(server.requests).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("429 without Retry-After uses linear backoff and exhausts into ApiError", async () => {
    const server = await mock(() => json({ message: "slow down" }, 429));
    const client = clientFor(server, { maxRetries: 2, baseDelayMs: 2 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(server.requests).toHaveLength(3);
  });

  test("a huge Retry-After value is capped so the client still returns", async () => {
    const server = await mock((call) =>
      call === 1 ? json({}, 429, { "Retry-After": "86400" }) : json({ value: [{ name: "ok" }] })
    );
    const started = Date.now();
    const result = await clientFor(server).operationsList();
    expect(result.value?.[0]?.name).toBe("ok");
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  test("a Retry-After HTTP-date falls back to linear backoff instead of retrying immediately", async () => {
    const server = await mock((call) =>
      call === 1
        ? json({}, 429, { "Retry-After": "Wed, 21 Oct 2026 07:28:00 GMT" })
        : json({ value: [{ name: "after-date" }] })
    );
    const started = Date.now();
    const result = await clientFor(server, { baseDelayMs: 30 }).operationsList();
    expect(result.value?.[0]?.name).toBe("after-date");
    expect(server.requests).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(25);
  });

  test("a negative Retry-After is ignored in favour of linear backoff", async () => {
    const server = await mock((call) => (call === 1 ? json({}, 503, { "Retry-After": "-5" }) : json({ value: [] })));
    const result = await clientFor(server, { baseDelayMs: 1 }).operationsList();
    expect(result).toEqual({ value: [] });
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: transient outage retries", () => {
  for (const status of [502, 503, 504]) {
    test(`${status} outages retry until the service recovers`, async () => {
      const server = await mock((call) =>
        call <= 2 ? json({ code: "Unavailable" }, status) : json({ value: [{ name: "recovered" }] })
      );
      const result = await clientFor(server, { maxRetries: 2 }).operationsList();
      expect(result.value?.[0]?.name).toBe("recovered");
      expect(server.requests).toHaveLength(3);
    });
  }

  test("500 is not retried and surfaces immediately", async () => {
    const server = await mock(() => json({ code: "InternalError" }, 500));
    const error = await clientFor(server, { maxRetries: 3 }).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.requests).toHaveLength(1);
  });

  test("a hang is retried after the per-attempt timeout, then succeeds", async () => {
    const server = await mock((call) => (call === 1 ? { hang: true } : json({ value: [] })));
    const client = clientFor(server, { maxRetries: 1, timeoutMs: 40 });
    const result = await client.operationsList();
    expect(result).toEqual({ value: [] });
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server trips the AbortController timeout", async () => {
    const server = await mock(() => ({ hang: true }));
    const client = clientFor(server, { maxRetries: 0, timeoutMs: 30 });
    const started = Date.now();
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("a caller abort during a hang rejects promptly", async () => {
    const server = await mock(() => ({ hang: true }));
    const controller = new AbortController();
    const client = clientFor(server, { maxRetries: 0, timeoutMs: 10_000 });
    const pending = client.operationsList({}, { signal: controller.signal });
    await waitFor(() => server.requests.length === 1);
    controller.abort();
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("an already-aborted signal never reaches the network", async () => {
    const server = await mock(() => json({ value: [] }));
    const controller = new AbortController();
    controller.abort();
    const client = clientFor(server);
    const error = await client.operationsList({}, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.requests).toHaveLength(0);
  });

  test("the timeout is not left behind after a fast response", async () => {
    const server = await mock(() => json({ value: [] }));
    const client = clientFor(server, { timeoutMs: 20 });
    await client.operationsList();
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(server.requests).toHaveLength(1);
  });
});
