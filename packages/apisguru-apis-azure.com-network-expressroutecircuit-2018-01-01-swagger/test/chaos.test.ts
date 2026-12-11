import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, ExpressRouteCircuitClient } from "../src/client";
import { ChaosServer } from "./chaos-server";

const server = new ChaosServer();
const REF = { subscriptionId: "sub", resourceGroupName: "rg", circuitName: "er1" };
const CIRCUIT = { id: "er1", name: "er1", location: "brazilsouth", tags: { tag1: "value1" } };

beforeAll(() => {
  server.start();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function client(maxRetries = 0, timeoutMs = 800): ExpressRouteCircuitClient {
  return new ExpressRouteCircuitClient({
    baseUrl: server.baseUrl,
    maxRetries,
    baseDelayMs: 1,
    timeoutMs,
  });
}

describe("chaos: 429 rate limiting with Retry-After backoff", () => {
  test("honours a numeric Retry-After then succeeds", async () => {
    server.scriptScenarios([
      { kind: "status", status: 429, headers: { "Retry-After": "1" } },
      { kind: "ok", body: CIRCUIT },
    ]);
    const started = Date.now();
    const result = await client(2).expressRouteCircuitsGet(REF);
    expect(result).toEqual(CIRCUIT);
    expect(server.requests).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("caps an absurd Retry-After instead of stalling the caller", async () => {
    server.scriptScenarios([
      { kind: "status", status: 429, headers: { "Retry-After": "3600" } },
      { kind: "ok", body: CIRCUIT },
    ]);
    const started = Date.now();
    await client(2).expressRouteCircuitsGet(REF);
    expect(Date.now() - started).toBeLessThan(5000);
    expect(server.requests).toHaveLength(2);
  });

  test("falls back to exponential backoff when Retry-After is missing or garbage", async () => {
    server.scriptScenarios([
      { kind: "status", status: 429 },
      { kind: "status", status: 429, headers: { "Retry-After": "not-a-number" } },
      { kind: "ok", body: CIRCUIT },
    ]);
    const result = await client(3).expressRouteCircuitsGet(REF);
    expect(result).toEqual(CIRCUIT);
    expect(server.requests).toHaveLength(3);
  });

  test("a Retry-After given as an HTTP date does not break the retry loop", async () => {
    server.scriptScenarios([
      { kind: "status", status: 429, headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" } },
      { kind: "ok", body: CIRCUIT },
    ]);
    await expect(client(2).expressRouteCircuitsGet(REF)).resolves.toEqual(CIRCUIT);
    expect(server.requests).toHaveLength(2);
  });

  test("surfaces ApiError 429 once the retry budget is spent", async () => {
    server.scriptScenarios([], { kind: "status", status: 429, body: { code: "TooManyRequests" } });
    const error = await client(1).expressRouteCircuitsListAll("sub").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(server.requests).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 then a 504 before succeeding", async () => {
    server.scriptScenarios([
      { kind: "status", status: 502 },
      { kind: "status", status: 504 },
      { kind: "ok", body: CIRCUIT },
    ]);
    await expect(client(2).expressRouteCircuitsGet(REF)).resolves.toEqual(CIRCUIT);
    expect(server.requests).toHaveLength(3);
  });

  test("retries a 503 with an HTML error page", async () => {
    server.scriptScenarios([
      { kind: "status", status: 503, headers: { "Content-Type": "text/html" } },
      { kind: "ok", body: CIRCUIT },
    ]);
    const result = await client(1).expressRouteCircuitsGet(REF);
    expect(result.name).toBe("er1");
    expect(server.requests).toHaveLength(2);
  });

  test("does not retry a 500 or a 501", async () => {
    server.scriptScenarios([{ kind: "status", status: 500 }]);
    await expect(client(3).expressRouteCircuitsGet(REF)).rejects.toThrow("HTTP 500");
    expect(server.requests).toHaveLength(1);
    server.reset();
    server.scriptScenarios([{ kind: "status", status: 501 }]);
    await expect(client(3).expressRouteCircuitsGet(REF)).rejects.toThrow("HTTP 501");
    expect(server.requests).toHaveLength(1);
  });

  test("a truncated 200 body is not retried because it is a client-visible payload error", async () => {
    server.scriptScenarios([{ kind: "truncated" }]);
    const error = await client(2).expressRouteCircuitsGet(REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.requests).toHaveLength(1);
  });

  test("a permanent outage exhausts retries with the last status", async () => {
    server.scriptScenarios([], { kind: "status", status: 503, body: { message: "down" } });
    const error = await client(2).expressRouteCircuitsGet(REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(server.requests).toHaveLength(3);
  });
});
