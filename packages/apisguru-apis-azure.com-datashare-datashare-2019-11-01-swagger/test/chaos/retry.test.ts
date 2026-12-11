/**
 * Chaos: throttling, transient outages and malformed responses.
 *
 * Each case drives the real SDK against a stateful mock whose behaviour changes
 * between attempts, and asserts on what actually left the client.
 */
import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../../src/client";
import { createHandlerHttp, createMockHttp } from "./mock-http";

const SUB = "433a8dfd-e5d5-4e77-ad86-90acdc75eb1a";
const RG = "SampleResourceGroup";
const ACCOUNT = "Account1";
const SHARE = "Share1";

const ACCOUNT_PARAMS = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT } as const;
const SHARE_PARAMS = { ...ACCOUNT_PARAMS, shareName: SHARE } as const;

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "";
}

describe("chaos: retryable statuses", () => {
  test("429 honours Retry-After and then succeeds", async () => {
    const mock = createMockHttp([
      { status: 429, body: { error: { code: "TooManyRequests" } }, headers: { "Retry-After": "1" } },
      { status: 200, body: { value: [{ name: SHARE }] } },
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 3 });
    const started = Date.now();
    const result = await client.sharesListByAccount(ACCOUNT_PARAMS);
    expect(result.value.length).toBe(1);
    expect(mock.requests.length).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("429 without Retry-After falls back to linear backoff", async () => {
    const mock = createMockHttp([
      { status: 429, body: { error: { code: "TooManyRequests" } } },
      { status: 429, body: { error: { code: "TooManyRequests" } } },
      { status: 200, body: { value: [] } },
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 5, maxRetries: 3 });
    const result = await client.sharesListByAccount(ACCOUNT_PARAMS);
    expect(result.value.length).toBe(0);
    expect(mock.requests.length).toBe(3);
  });

  for (const status of [502, 503, 504]) {
    test(`${status} transient outage is retried until success`, async () => {
      const mock = createMockHttp([
        { status, body: { error: { code: "Unavailable" } } },
        { status, body: { error: { code: "Unavailable" } } },
        { status: 200, body: { name: SHARE } },
      ]);
      const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 3 });
      const share = await client.sharesGet(SHARE_PARAMS);
      expect(share.name).toBe(SHARE);
      expect(mock.requests.length).toBe(3);
    });
  }

  test("a persistent 503 surfaces the final status once retries are spent", async () => {
    const unavailable = { status: 503, body: { error: { code: "Unavailable" } } } as const;
    const mock = createMockHttp([unavailable, unavailable, unavailable]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    let caught: unknown = null;
    try {
      await client.operationsList();
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect((caught as ApiError).status).toBe(503);
    expect(mock.requests.length).toBe(3);
  });

  test("429 with a hostile Retry-After is clamped instead of sleeping forever", async () => {
    const mock = createMockHttp([
      { status: 429, body: {}, headers: { "Retry-After": "99999" } },
      { status: 200, body: { value: [] } },
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await client.operationsList();
    expect(Date.now() - started).toBeLessThan(5000);
    expect(mock.requests.length).toBe(2);
  });

  test("a 502 followed by a 503 keeps the last retryable failure", async () => {
    const mock = createHandlerHttp((request) =>
      request.index === 0
        ? { status: 502, body: { error: { code: "BadGateway" } } }
        : { status: 503, body: { error: { code: "Unavailable" } } }
    );
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    let caught: unknown = null;
    try {
      await client.operationsList();
    } catch (error) {
      caught = error;
    }
    expect((caught as ApiError).status).toBe(503);
    expect(mock.requests.length).toBe(2);
  });

  test("a 500 is surfaced immediately because it is not a declared retryable status", async () => {
    const mock = createMockHttp([{ status: 500, body: { error: { code: "Boom" } } }]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 3 });
    let caught: unknown = null;
    try {
      await client.operationsList();
    } catch (error) {
      caught = error;
    }
    expect((caught as ApiError).status).toBe(500);
    expect(mock.requests.length).toBe(1);
  });

  test("maxRetries zero sends exactly one request", async () => {
    const mock = createMockHttp([{ status: 429, body: {}, headers: { "Retry-After": "0" } }]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    let caught: unknown = null;
    try {
      await client.operationsList();
    } catch (error) {
      caught = error;
    }
    expect((caught as ApiError).status).toBe(429);
    expect(mock.requests.length).toBe(1);
  });

  test("a 404 is never retried", async () => {
    const mock = createMockHttp([{ status: 404, body: { error: { code: "NotFound" } } }]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 3 });
    let caught: unknown = null;
    try {
      await client.sharesGet(SHARE_PARAMS);
    } catch (error) {
      caught = error;
    }
    expect((caught as ApiError).status).toBe(404);
    expect(mock.requests.length).toBe(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON on a 200 is reported as a malformed body", async () => {
    const mock = createMockHttp([{ status: 200, raw: '{"value":[{"name":"Share' }]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    let caught: unknown = null;
    try {
      await client.operationsList();
    } catch (error) {
      caught = error;
    }
    expect(messageOf(caught)).toContain("Malformed JSON");
    expect((caught as ApiError).status).toBe(200);
  });

  test("malformed JSON on an error status is retried as a transport fault", async () => {
    const mock = createMockHttp([
      { status: 503, raw: "<html>gateway</html>" },
      { status: 200, body: { value: [] } },
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.operationsList();
    expect(result.value.length).toBe(0);
    expect(mock.requests.length).toBe(2);
  });

  test("an empty 204 DELETE resolves to undefined", async () => {
    const mock = createMockHttp([{ status: 204 }]);
    const client = new OrchidClient({ fetch: mock.fetch });
    const result = await client.invitationsDelete({ ...SHARE_PARAMS, invitationName: "Invitation1" });
    expect(result).toBeUndefined();
    expect(mock.requests[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined instead of throwing", async () => {
    const mock = createMockHttp([{ status: 200, raw: "" }]);
    const client = new OrchidClient({ fetch: mock.fetch });
    const result = await client.accountsGet(ACCOUNT_PARAMS);
    expect(result).toBeUndefined();
  });

  test("an empty 429 body still retries", async () => {
    const mock = createMockHttp([{ status: 429, raw: "" }, { status: 200, body: { value: [] } }]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.operationsList();
    expect(result.value.length).toBe(0);
    expect(mock.requests.length).toBe(2);
  });
});
