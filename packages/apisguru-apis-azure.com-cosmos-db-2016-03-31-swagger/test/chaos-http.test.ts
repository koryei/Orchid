import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { startChaosServer, json, hangUntilAborted, type ChaosServer } from "./chaos-server";

const scope = { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" };
const tableScope = { ...scope, tableName: "t1" };

let server: ChaosServer | null = null;

function chaos(): ChaosServer {
  const started = startChaosServer(() => json({ value: [] }));
  server = started;
  return started;
}

afterEach(() => {
  server?.stop();
  server = null;
});

describe("stateful chaos mock HTTP", () => {
  test("429 honours Retry-After then succeeds", async () => {
    const s = chaos();
    s.handler = (_req, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json({ value: [{ id: "t1" }] });
    const client = new OrchidClient({ baseUrl: s.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const startedAt = Date.now();
    await expect(client.listTables(scope)).resolves.toEqual({ value: [{ id: "t1" }] });
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(900);
    expect(s.requests).toHaveLength(2);
  });

  test("429 is capped at 2s so a hostile Retry-After cannot stall the client", async () => {
    const s = chaos();
    s.handler = (_req, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "3600" }) : json({ value: [{ name: "op" }] });
    const client = new OrchidClient({ baseUrl: s.baseUrl, maxRetries: 1, timeoutMs: 5_000 });
    const startedAt = Date.now();
    await expect(client.listOperations()).resolves.toEqual({ value: [{ name: "op" }] });
    expect(Date.now() - startedAt).toBeLessThan(2_900);
  });

  test("429 with a non-numeric Retry-After falls back to exponential backoff", async () => {
    const s = chaos();
    s.handler = (_req, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "later" }) : json({ value: [] });
    const client = new OrchidClient({ baseUrl: s.baseUrl, baseDelayMs: 2, maxRetries: 2 });
    await expect(client.listSqlDatabases(scope)).resolves.toEqual({ value: [] });
    expect(s.requests).toHaveLength(2);
  });

  test("429 exhaustion surfaces ApiError with the retry body", async () => {
    const s = chaos();
    s.handler = () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" });
    const client = new OrchidClient({ baseUrl: s.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listTables(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(s.requests).toHaveLength(3);
  });

  test("502 transient outage is retried", async () => {
    const s = chaos();
    s.handler = (_req, call) => (call === 1 ? json({}, 502) : json({ value: [] }));
    const client = new OrchidClient({ baseUrl: s.baseUrl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(s.requests).toHaveLength(2);
  });

  test("503 transient outage is retried", async () => {
    const s = chaos();
    s.handler = (_req, call) => (call <= 2 ? json({}, 503) : json({ value: [] }));
    const client = new OrchidClient({ baseUrl: s.baseUrl, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(s.requests).toHaveLength(3);
  });

  test("504 gateway timeout is retried and then reported", async () => {
    const s = chaos();
    s.handler = () => new Response(null, { status: 504 });
    const client = new OrchidClient({ baseUrl: s.baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) expect(error.status).toBe(504);
    expect(s.requests).toHaveLength(2);
  });

  test("400 is not retried", async () => {
    const s = chaos();
    s.handler = () => json({ message: "bad request" }, 400);
    const client = new OrchidClient({ baseUrl: s.baseUrl, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 400");
    expect(s.requests).toHaveLength(1);
  });

  test("AbortController timeout aborts a hanging request", async () => {
    const s = chaos();
    s.handler = (request) => hangUntilAborted(request);
    const client = new OrchidClient({ baseUrl: s.baseUrl, timeoutMs: 25, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(s.requests).toHaveLength(1);
  });

  test("a hanging request is retried before giving up", async () => {
    const s = chaos();
    s.handler = (request) => hangUntilAborted(request);
    const client = new OrchidClient({ baseUrl: s.baseUrl, timeoutMs: 20, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listOperations()).rejects.toBeInstanceOf(Error);
    expect(s.requests).toHaveLength(3);
  });

  test("malformed JSON on a 200 is rejected", async () => {
    const s = chaos();
    s.handler = () => new Response("{\"value\": [", { status: 200 });
    const client = new OrchidClient({ baseUrl: s.baseUrl, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error keeps the raw text", async () => {
    const s = chaos();
    s.handler = () => new Response("<html>bad gateway</html>", { status: 400 });
    const error = await new OrchidClient({ baseUrl: s.baseUrl, maxRetries: 0 })
      .listOperations()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("204 No Content resolves to undefined", async () => {
    const s = chaos();
    s.handler = () => new Response(null, { status: 204 });
    await expect(new OrchidClient({ baseUrl: s.baseUrl }).deleteTable(tableScope)).resolves.toBeUndefined();
  });

  test("truncated JSON body is rejected", async () => {
    const s = chaos();
    s.handler = () => new Response("{\"value\": [1, 2", { status: 200 });
    await expect(new OrchidClient({ baseUrl: s.baseUrl, maxRetries: 0 }).listOperations()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("GET responses are cached while mutations clear the cache", async () => {
    const s = chaos();
    s.handler = () => json({ value: [{ id: "t1" }] });
    const client = new OrchidClient({ baseUrl: s.baseUrl });
    await client.listTables(scope);
    await client.listTables(scope);
    expect(s.requests).toHaveLength(1);
    await client.createUpdateTable(tableScope, { properties: {} });
    await client.listTables(scope);
    expect(s.requests).toHaveLength(3);
  });

  test("caller abort stops retries immediately", async () => {
    const s = chaos();
    const controller = new AbortController();
    s.handler = (request) => {
      controller.abort();
      return hangUntilAborted(request);
    };
    const client = new OrchidClient({ baseUrl: s.baseUrl, timeoutMs: 500, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toBeInstanceOf(Error);
    expect(s.requests).toHaveLength(1);
  });
});
