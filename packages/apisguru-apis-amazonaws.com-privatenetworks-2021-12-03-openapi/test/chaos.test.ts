import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  PrivateNetworksApiError,
  PrivateNetworksClient,
  type PingResponse,
} from "../src/client";
import {
  NETWORK_ARN,
  ORDER_ARN,
  capture,
  createHarness,
  type ChaosHarness,
} from "./chaos-harness";

const harness: ChaosHarness = createHarness();

beforeAll(() => {
  harness.start();
});

afterAll(() => {
  harness.stop();
});

function client(options: { timeoutMs?: number; maxRetries?: number } = {}): PrivateNetworksClient {
  return harness.client(options);
}

describe("chaos: 429 rate limits", () => {
  test("honours Retry-After seconds and then succeeds", async () => {
    harness.reset();
    harness.enqueue({ status: 429, headers: { "Retry-After": "1" }, body: { code: "Throttled" } });
    const started = Date.now();
    const result = await client().getNetwork({ networkArn: NETWORK_ARN });
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(harness.requests).toHaveLength(2);
    expect((result as { ok?: boolean }).ok).toBe(true);
  });

  test("caps a huge Retry-After so a hostile header cannot stall the client", async () => {
    harness.reset();
    harness.enqueue({ status: 429, headers: { "Retry-After": "86400" } });
    const started = Date.now();
    await client({ maxRetries: 1 }).getOrder({ orderArn: ORDER_ARN });
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(harness.requests).toHaveLength(2);
  });

  test("falls back to linear backoff when Retry-After is not a number", async () => {
    harness.reset();
    harness.enqueue({ status: 429, headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" } });
    await client({ maxRetries: 1 }).ping();
    expect(harness.requests).toHaveLength(2);
  });

  test("surfaces a 429 after the retry budget is exhausted", async () => {
    harness.reset();
    harness.enqueue({ status: 429 }, { status: 429 });
    const error = await capture(client({ maxRetries: 1 }).ping());
    expect(error).toBeInstanceOf(PrivateNetworksApiError);
    expect((error as PrivateNetworksApiError).status).toBe(429);
    expect(harness.requests).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("recovers from 502 then 503 then 504", async () => {
    harness.reset();
    harness.enqueue(
      { status: 502 },
      { status: 503 },
      { status: 504 },
      { status: 200, body: { status: "ok" } }
    );
    const result = await client({ maxRetries: 3 }).ping();
    expect((result as PingResponse).status).toBe("ok");
    expect(harness.requests).toHaveLength(4);
  });

  test("a 503 without Retry-After still retries", async () => {
    harness.reset();
    harness.enqueue({ status: 503 });
    await client({ maxRetries: 1 }).ping();
    expect(harness.requests).toHaveLength(2);
  });

  test("a 500 with a non-JSON body is retried", async () => {
    harness.reset();
    harness.enqueue({ status: 500, raw: "boom" });
    const result = await client({ maxRetries: 1 }).ping();
    expect(result).toBeDefined();
    expect(harness.requests).toHaveLength(2);
  });

  test("a 400 is never retried", async () => {
    harness.reset();
    harness.enqueue({ status: 400, body: { code: "ValidationException" } });
    const error = await capture(client().getOrder({ orderArn: ORDER_ARN }));
    expect((error as PrivateNetworksApiError).status).toBe(400);
    expect(harness.requests).toHaveLength(1);
  });

  test("a 404 is never retried and exposes the error code", async () => {
    harness.reset();
    harness.enqueue({ status: 404, body: { __type: "com.amazon#NotFoundException" } });
    const error = await capture(client().getNetwork({ networkArn: NETWORK_ARN }));
    expect((error as PrivateNetworksApiError).code).toBe("NotFoundException");
    expect(harness.requests).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request once timeoutMs elapses", async () => {
    harness.reset();
    harness.enqueue({ hang: true });
    const started = Date.now();
    const error = await capture(client({ timeoutMs: 50, maxRetries: 0 }).ping());
    expect(error).not.toBeNull();
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  test("retries a timed-out request when retries remain", async () => {
    harness.reset();
    harness.enqueue({ hang: true }, { status: 200, body: { status: "recovered" } });
    const result = await client({ timeoutMs: 50, maxRetries: 1 }).ping();
    expect((result as PingResponse).status).toBe("recovered");
    expect(harness.requests).toHaveLength(2);
  });

  test("an already aborted external signal stops the request", async () => {
    harness.reset();
    const controller = new AbortController();
    controller.abort();
    const aborted = new PrivateNetworksClient({
      baseUrl: harness.baseUrl(),
      maxRetries: 0,
      signal: controller.signal,
    });
    const error = await capture(aborted.ping());
    expect(error).not.toBeNull();
  });

  test("aborting mid-flight rejects instead of retrying", async () => {
    harness.reset();
    harness.enqueue({ delayMs: 200 });
    const controller = new AbortController();
    const aborted = new PrivateNetworksClient({
      baseUrl: harness.baseUrl(),
      maxRetries: 2,
      signal: controller.signal,
    });
    const pending = capture(aborted.ping());
    setTimeout(() => controller.abort(), 20);
    const error = await pending;
    expect(error).not.toBeNull();
    expect(harness.requests.length).toBeLessThanOrEqual(1);
  });
});
