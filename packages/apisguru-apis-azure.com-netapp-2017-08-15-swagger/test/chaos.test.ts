/**
 * Stateful chaos mock HTTP tests for the NetApp SDK transport: rate limits with
 * `Retry-After`, transient 502/503/504 outages, AbortController timeouts,
 * malformed JSON and empty 204/202 responses.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, NetAppClient, type FetchLike } from "../src/client";
import { captureError } from "./chaos-tail";
import { ChaosServer, created, empty, failure, hang, malformed, ok } from "./mock-server";
import { CHAOS_SCOPE, PREMIUM_POOL } from "./pool-fixture";

const SUBSCRIPTION = CHAOS_SCOPE.subscriptionId;
const RESOURCE_GROUP = CHAOS_SCOPE.resourceGroupName;
const SCOPE = CHAOS_SCOPE;

let server: ChaosServer;

beforeEach(() => {
  server = new ChaosServer().start();
});

afterEach(() => {
  server.stop();
});

function client(options: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number } = {}): NetAppClient {
  return new NetAppClient({
    fetch: server.fetch(),
    baseDelayMs: options.baseDelayMs ?? 1,
    maxRetries: options.maxRetries ?? 2,
    timeoutMs: options.timeoutMs ?? 1_000,
  });
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("honours a fractional Retry-After before succeeding", async () => {
    server.script([failure(429, { "Retry-After": "0.05" }), ok({ value: [] })]);
    const started = performance.now();
    const result = await client().listAccounts(SUBSCRIPTION, RESOURCE_GROUP);
    const elapsed = performance.now() - started;
    expect(result).toEqual({ value: [] } as never);
    expect(server.hits).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(30);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    server.script([failure(429), failure(429), ok({ value: [{ location: "eastus", properties: {} }] })]);
    const result = await client().listAccounts(SUBSCRIPTION, RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(server.hits).toBe(3);
  });

  test("exhausting the retry budget surfaces the final 429 ApiError", async () => {
    server.script([failure(429, { "Retry-After": "0" }, { code: "TooManyRequests", message: "slow" })]);
    const error = await captureError(client({ maxRetries: 1 }).listAccounts(SUBSCRIPTION, RESOURCE_GROUP));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "slow" });
    }
    expect(server.hits).toBe(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries 502, 503 and 504 in sequence and then succeeds", async () => {
    const payload = { value: [{ name: "Microsoft.NetApp/operations" }] };
    server.script([failure(502), failure(503), failure(504), ok(payload)]);
    const result = await client({ maxRetries: 3 }).listOperations();
    expect(result).toEqual(payload as never);
    expect(server.hits).toBe(4);
  });

  test("gives up after the retry budget with the last status", async () => {
    server.script([failure(503)]);
    const error = await captureError(client({ maxRetries: 1 }).listOperations());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(server.hits).toBe(2);
  });

  test("retries network failures and then succeeds", async () => {
    const inner = server.fetch();
    let attempts = 0;
    const flaky: FetchLike = async (input, init) => {
      attempts += 1;
      if (attempts <= 2) {
        throw new TypeError("socket hang up");
      }
      return inner(input, init);
    };
    server.script([ok({ value: [] })]);
    const netClient = new NetAppClient({ fetch: flaky, baseDelayMs: 1, maxRetries: 2 });
    const result = await netClient.listOperations();
    expect(result).toEqual({ value: [] } as never);
    expect(attempts).toBe(3);
    expect(server.hits).toBe(1);
  });

  test("exhausted network failures are wrapped and never leak the token", async () => {
    const failing: FetchLike = async () => {
      throw new TypeError("connection refused");
    };
    const netClient = new NetAppClient({
      fetch: failing,
      token: "super-secret-bearer",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await captureError(netClient.listOperations());
    expect(error.name).toBe("NetAppRequestError");
    expect(error.message).not.toContain("super-secret-bearer");
  });

  test("non-retryable 404 and 500 statuses are attempted exactly once", async () => {
    server.script([failure(404)]);
    const notFound = await captureError(client().getAccount(SCOPE));
    expect(notFound instanceof ApiError && notFound.status === 404).toBe(true);
    expect(server.hits).toBe(1);

    server.reset();
    server.script([failure(500)]);
    const serverError = await captureError(client().getAccount(SCOPE));
    expect(serverError instanceof ApiError && serverError.status === 500).toBe(true);
    expect(server.hits).toBe(1);
  });

  test("concurrent 503 storms each recover independently", async () => {
    server.script([failure(503), failure(502), ok({ value: [] })]);
    const sdk = client({ maxRetries: 2 });
    const results = await Promise.all(Array.from({ length: 20 }, () => sdk.listOperations()));
    expect(results).toHaveLength(20);
    expect(server.hits).toBe(22);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("a hanging request is aborted at the timeout with no retries", async () => {
    server.script([hang()]);
    const started = performance.now();
    const error = await captureError(client({ timeoutMs: 25, maxRetries: 0 }).listOperations());
    const elapsed = performance.now() - started;
    expect(error.message).toContain("Request aborted");
    expect(elapsed).toBeLessThan(1_500);
  });

  test("a timed-out attempt is retried and can then succeed", async () => {
    server.script([hang(), ok({ value: [] })]);
    const result = await client({ timeoutMs: 25, maxRetries: 1 }).listOperations();
    expect(result).toEqual({ value: [] } as never);
    expect(server.hits).toBe(2);
  });

  test("a caller abort during a hanging request rejects", async () => {
    server.script([hang()]);
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5_000, maxRetries: 0 }).listOperations({
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 10);
    const error = await captureError(pending);
    expect(error.message).toContain("Request aborted");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 2xx is rejected as an ApiError", async () => {
    server.script([malformed(200)]);
    const error = await captureError(client({ maxRetries: 0 }).listOperations());
    expect(error instanceof ApiError).toBe(true);
    expect(error.message).toBe("Malformed JSON response");
  });

  test("malformed JSON on a retryable status is retried and can recover", async () => {
    server.script([malformed(503), ok({ value: [{ name: "op" }] })]);
    const result = await client({ maxRetries: 1 }).listOperations();
    expect(result.value?.[0]?.name).toBe("op");
    expect(server.hits).toBe(2);
  });

  test("an empty 204 body resolves to undefined for DELETE", async () => {
    server.script([empty(204)]);
    await expect(client().deleteAccount(SCOPE)).resolves.toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("an empty 202 body resolves for a delete", async () => {
    server.script([empty(202)]);
    await expect(client().deletePool({ ...SCOPE, poolName: "pool1" })).resolves.toBeUndefined();
  });

  test("an empty 200 body decodes to undefined", async () => {
    server.script([{ status: 200 }]);
    const result = await client().listOperations();
    expect(result).toBeUndefined();
  });

  test("a 201 with a JSON body is decoded for create calls", async () => {
    server.script([created(PREMIUM_POOL)]);
    const result = await client().createOrUpdatePool({ ...SCOPE, poolName: "pool1" }, PREMIUM_POOL);
    expect(result).toEqual(PREMIUM_POOL as never);
  });
});
