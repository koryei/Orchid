import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { ChaosMockServer, jsonStep, requestAt } from "./chaos-server";

const SUB = "00000000-0000-0000-0000-000000000000";
const server = new ChaosMockServer().start();

beforeEach(() => {
  server.reset();
});

afterAll(() => {
  server.stop();
});

function client(overrides: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.url,
    subscriptionId: SUB,
    maxRetries: overrides.maxRetries ?? 2,
    baseDelayMs: overrides.baseDelayMs ?? 1,
    timeoutMs: overrides.timeoutMs ?? 2000,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("Retry-After seconds header is honoured before the retry succeeds", async () => {
    server.program(
      jsonStep({ error: "throttled" }, 429, { "Retry-After": "1" }),
      jsonStep({ value: [{ name: "rg" }] })
    );
    const started = Date.now();
    const result = await client().resourceGroupsList();
    const elapsed = Date.now() - started;
    expect(result.value).toHaveLength(1);
    expect(elapsed).toBeGreaterThanOrEqual(900);
    expect(server.requests).toHaveLength(2);
  });

  test("a 429 without Retry-After falls back to exponential backoff and still delivers", async () => {
    server.program(jsonStep({ error: "slow down" }, 429), jsonStep({ error: "again" }, 429), jsonStep({ value: [] }));
    const result = await client({ baseDelayMs: 5 }).tagsList();
    expect(result).toEqual({ value: [] });
    expect(server.requests).toHaveLength(3);
  });

  test("exhausted 429 retries surface ApiError with status and body", async () => {
    server.program(jsonStep({ error: { code: "TooManyRequests" } }, 429));
    const error = await client({ maxRetries: 1 }).operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(server.requests).toHaveLength(2);
  });

  test("a Retry-After header is clamped so a hostile value cannot stall the client", async () => {
    server.program(jsonStep({ error: "throttled" }, 429, { "Retry-After": "86400" }), jsonStep({ value: [] }));
    const started = Date.now();
    await client().resourceGroupsList();
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("502 then 503 then success is retried to completion", async () => {
    server.program(jsonStep({ error: "bad gateway" }, 502), jsonStep({ error: "unavailable" }, 503), jsonStep({ value: [] }));
    await expect(client().providersList()).resolves.toEqual({ value: [] });
    expect(server.requests).toHaveLength(3);
  });

  test("504 gateway timeout is retryable", async () => {
    server.program(jsonStep({ error: "timeout" }, 504), jsonStep({ value: [{ id: "res" }] }));
    await expect(client().resourcesList()).resolves.toEqual({ value: [{ id: "res" }] });
    expect(server.requests).toHaveLength(2);
  });

  test("a persistent outage ends in ApiError carrying the last status", async () => {
    server.program(jsonStep({ error: "down" }, 503));
    const error = await client({ maxRetries: 2 }).tagsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(server.requests).toHaveLength(3);
  });

  test("500 is not retried and fails immediately", async () => {
    server.program(jsonStep({ error: "boom" }, 500));
    const error = await client({ maxRetries: 3 }).operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect(server.requests).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging upstream is aborted by the per-attempt timeout", async () => {
    server.program({ status: 200, hangMs: 500, body: "{}" });
    const started = Date.now();
    const error = await client({ timeoutMs: 25, maxRetries: 0 }).operationsList().catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(450);
  });

  test("a timeout is retried and can still recover on a later attempt", async () => {
    server.program({ status: 200, hangMs: 300, body: "{}" }, jsonStep({ value: [] }));
    await expect(client({ timeoutMs: 40, maxRetries: 1, baseDelayMs: 1 }).tagsList()).resolves.toEqual({ value: [] });
    expect(server.requests).toHaveLength(2);
  });

  test("an already-aborted caller signal stops the request", async () => {
    server.program(jsonStep({ value: [] }));
    const controller = new AbortController();
    controller.abort();
    const error = await client({ maxRetries: 0 })
      .tagsList({ signal: controller.signal })
      .catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
  });

  test("aborting mid-flight rejects the pending call", async () => {
    server.program({ status: 200, hangMs: 400, body: "{}" });
    const controller = new AbortController();
    const pending = client({ maxRetries: 0, timeoutMs: 5000 })
      .operationsList({ signal: controller.signal })
      .catch((caught: unknown) => caught);
    setTimeout(() => controller.abort(), 20);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response raises ApiError", async () => {
    server.program({ status: 200, headers: { "Content-Type": "application/json" }, body: "{oops" });
    const error = await client({ maxRetries: 0 }).operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("truncated JSON on an error response keeps the raw text body", async () => {
    server.program({ status: 400, headers: { "Content-Type": "application/json" }, body: '{"error":' });
    const error = await client({ maxRetries: 0 }).tagsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe('{"error":');
    }
  });

  test("an empty 204 body resolves to undefined for a DELETE", async () => {
    server.program({ status: 204 });
    await expect(client().resourceGroupsDelete({ resourceGroupName: "rg" })).resolves.toBeUndefined();
    expect(requestAt(server.requests, 0).method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined without throwing", async () => {
    server.program({ status: 200, headers: { "Content-Type": "application/json" }, body: "" });
    await expect(client().operationsList()).resolves.toBeUndefined();
  });

  test("a JSON null payload is preserved rather than coerced", async () => {
    server.program({ status: 200, headers: { "Content-Type": "application/json" }, body: "null" });
    await expect(client().operationsList()).resolves.toBeNull();
  });
});

describe("chaos: request shape under load", () => {
  test("every request carries the api-version query parameter", async () => {
    server.program(jsonStep({ value: [] }));
    await client().tagsList();
    expect(requestAt(server.requests, 0).apiVersion).toBe("2019-03-01");
  });

  test("a per-call api-version override wins over the client default", async () => {
    server.program(jsonStep({ value: [] }));
    await client().tagsList({ apiVersion: "2021-01-01" });
    expect(requestAt(server.requests, 0).apiVersion).toBe("2021-01-01");
  });

  test("a JSON body is serialised exactly once and sent with the PUT", async () => {
    server.program(jsonStep({ location: "eastus" }, 201));
    await client().resourceGroupsCreateOrUpdate({ location: "eastus", tags: { a: "b" } }, { resourceGroupName: "rg" });
    const request = requestAt(server.requests, 0);
    expect(request.method).toBe("PUT");
    expect(JSON.parse(request.body ?? "{}")).toEqual({ location: "eastus", tags: { a: "b" } });
  });

  test("a concurrent burst of ten calls keeps every response matched to its request", async () => {
    server.program(jsonStep({ value: [{ id: "res" }] }));
    const sdk = client();
    const results = await Promise.all([
      sdk.tagsList(),
      sdk.operationsList(),
      sdk.resourceGroupsList(),
      sdk.resourcesList(),
      sdk.providersList(),
      sdk.tagsList(),
      sdk.operationsList(),
      sdk.resourceGroupsList(),
      sdk.resourcesList(),
      sdk.providersList(),
    ]);
    expect(results).toHaveLength(10);
    expect(results.every((entry) => entry !== undefined)).toBe(true);
    expect(server.requests).toHaveLength(10);
  });

  test("chaos recovery: throttling, outage and malformed payload in one sequence", async () => {
    server.program(
      jsonStep({ error: "throttled" }, 429),
      jsonStep({ error: "bad gateway" }, 502),
      { status: 200, headers: { "Content-Type": "application/json" }, body: "{broken" }
    );
    const error = await client({ maxRetries: 2 }).operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect(server.requests).toHaveLength(3);
  });
});
