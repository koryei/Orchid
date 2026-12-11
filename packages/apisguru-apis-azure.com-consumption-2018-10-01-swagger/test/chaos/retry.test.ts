import { beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../../src/client";
import {
  createChaosServer,
  emptyResponse,
  flakyRoute,
  jsonResponse,
  textResponse,
  type ChaosServer,
} from "./mock-server";

const OPERATIONS = "/providers/Microsoft.Consumption/operations";

let server: ChaosServer;

beforeEach(() => {
  server = createChaosServer();
});

function client(maxRetries = 2, baseDelayMs = 1): OrchidClient {
  return new OrchidClient({ fetch: server.fetch, maxRetries, baseDelayMs });
}

describe("chaos: 429 rate limiting", () => {
  test("Retry-After delta-seconds is honoured before the retry", async () => {
    server.route(OPERATIONS, (_request, attempt) =>
      attempt === 1
        ? jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "1" })
        : jsonResponse({ value: [] })
    );
    const started = Date.now();
    await expect(client().operationsList()).resolves.toEqual({ value: [] });
    expect(server.hits(OPERATIONS)).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("an oversized Retry-After is capped so one request cannot stall the client", async () => {
    server.route(OPERATIONS, (_request, attempt) =>
      attempt === 1
        ? jsonResponse({}, 429, { "Retry-After": "86400" })
        : jsonResponse({ value: [] })
    );
    const started = Date.now();
    await expect(client().operationsList()).resolves.toEqual({ value: [] });
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(server.hits(OPERATIONS)).toBe(2);
  });

  test("an HTTP-date Retry-After is parsed, and a malformed one falls back to backoff", async () => {
    const soon = new Date(Date.now() + 1_000).toUTCString();
    server.route(OPERATIONS, (_request, attempt) => {
      if (attempt === 1) {
        return jsonResponse({}, 429, { "Retry-After": soon });
      }
      if (attempt === 2) {
        return jsonResponse({}, 429, { "Retry-After": "not-a-date" });
      }
      return jsonResponse({ value: [] });
    });
    const started = Date.now();
    await expect(client(2).operationsList()).resolves.toEqual({ value: [] });
    expect(server.hits(OPERATIONS)).toBe(3);
    expect(Date.now() - started).toBeGreaterThanOrEqual(500);
  });

  test("exhausted 429 retries surface the ApiError with the parsed body", async () => {
    server.route(OPERATIONS, () => jsonResponse({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }));
    const error = await client(1).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(server.hits(OPERATIONS)).toBe(2);
  });

  test("rate limiting on one endpoint does not leak state into another", async () => {
    const budgets = "/subscriptions/sub-1/providers/Microsoft.Consumption/budgets";
    server.route(OPERATIONS, () => jsonResponse({}, 429, { "Retry-After": "0" }));
    server.route(budgets, () => jsonResponse({ value: [{ name: "b1" }] }));
    const sdk = client(0);
    await expect(sdk.budgetsList("sub-1")).resolves.toEqual({ value: [{ name: "b1" }] });
    await expect(sdk.operationsList()).rejects.toThrow("HTTP 429");
    expect(server.hits(budgets)).toBe(1);
    expect(server.hits(OPERATIONS)).toBe(1);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  for (const status of [502, 503, 504]) {
    test(`${status} is retried until the service recovers`, async () => {
      server.route(OPERATIONS, flakyRoute(2, status));
      await expect(client(2).operationsList()).resolves.toEqual({ value: [{ name: "recovered" }] });
      expect(server.hits(OPERATIONS)).toBe(3);
    });
  }

  test("an outage longer than the retry budget fails fast with the last status", async () => {
    server.route(OPERATIONS, () => jsonResponse({ error: { code: "ServiceUnavailable" } }, 503));
    const error = await client(2).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(server.hits(OPERATIONS)).toBe(3);
  });

  test("a 500 is not retried (only 429/502/503/504 are transient)", async () => {
    server.route(OPERATIONS, () => jsonResponse({ error: { code: "InternalError" } }, 500));
    await expect(client(3).operationsList()).rejects.toThrow("HTTP 500");
    expect(server.hits(OPERATIONS)).toBe(1);
  });

  test("a network failure is retried and then succeeds", async () => {
    server.route(OPERATIONS, (_request, attempt) => {
      if (attempt === 1) {
        throw new TypeError("fetch failed");
      }
      return jsonResponse({ value: [] });
    });
    await expect(client(2).operationsList()).resolves.toEqual({ value: [] });
    expect(server.hits(OPERATIONS)).toBe(2);
  });

  test("a persistent network failure rejects with the transport error", async () => {
    server.route(OPERATIONS, () => {
      throw new TypeError("fetch failed");
    });
    await expect(client(1).operationsList()).rejects.toThrow("fetch failed");
    expect(server.hits(OPERATIONS)).toBe(2);
  });
});

describe("chaos: payload decoding", () => {
  test("malformed JSON on a 200 is rejected instead of silently returning text", async () => {
    server.route(OPERATIONS, () => textResponse('{"value": [', 200));
    await expect(client(0).operationsList()).rejects.toThrow("Malformed JSON response");
    expect(server.hits(OPERATIONS)).toBe(1);
  });

  test("malformed JSON on an error status keeps the raw text in the ApiError body", async () => {
    server.route(OPERATIONS, () => textResponse("<html>bad gateway</html>", 400));
    const error = await client(0).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 body decodes to undefined for a DELETE", async () => {
    const budgets = "/subscriptions/sub-1/providers/Microsoft.Consumption/budgets/b1";
    server.route(budgets, () => emptyResponse(204));
    await expect(client(0).budgetsDelete("sub-1", "b1")).resolves.toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body decodes to undefined instead of throwing", async () => {
    server.route(OPERATIONS, () => new Response("", { status: 200 }));
    await expect(client(0).operationsList()).resolves.toBeUndefined();
  });

  test("a truncated JSON payload is treated as malformed", async () => {
    server.route(OPERATIONS, () => textResponse('{"value":[{"name":"a"', 200));
    await expect(client(0).operationsList()).rejects.toThrow("Malformed JSON response");
  });
});
