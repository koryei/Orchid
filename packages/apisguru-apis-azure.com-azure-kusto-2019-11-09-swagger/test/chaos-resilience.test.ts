import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMockRegistry, json, raw, sleep, type MockRegistry } from "./mock-server";

const registry: MockRegistry = createMockRegistry();
afterEach(() => registry.stopAll());

const SUB = "12345678-1234-1234-1234-123456789098";
const scope = { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "cluster" };

describe("429 rate limiting", () => {
  test("honours a numeric Retry-After before the retry succeeds", async () => {
    const server = registry.mock((_req, hit) =>
      hit === 1 ? json({ error: "throttled" }, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    await expect(client.clustersList({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(server.hits()).toBe(2);
  });

  test("caps an absurd Retry-After so a hostile header cannot stall the client", async () => {
    const server = registry.mock((_req, hit) =>
      hit === 1 ? json({}, 429, { "Retry-After": "86400" }) : json({ ok: true })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.clustersGet(scope);
    expect(result as unknown).toEqual({ ok: true });
    expect(Date.now() - started).toBeLessThan(5000);
    expect(server.hits()).toBe(2);
  });

  test("falls back to linear backoff when Retry-After is missing or non-numeric", async () => {
    const server = registry.mock((_req, hit) => {
      if (hit === 1) return json({}, 429);
      if (hit === 2) return json({}, 429, { "Retry-After": "soon" });
      return json({ value: [{ name: "done" }] });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 2 });
    const result = await client.clustersListSkus({ subscriptionId: SUB });
    expect(result.value).toHaveLength(1);
    expect(server.hits()).toBe(3);
  });

  test("surfaces the last 429 as an ApiError once retries are exhausted", async () => {
    const server = registry.mock(() => json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.clustersList({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(server.hits()).toBe(3);
  });

  test("a 429 does not poison a later unrelated request", async () => {
    const server = registry.mock((req, hit) =>
      hit === 1 ? json({}, 429, { "Retry-After": "0" }) : json({ path: new URL(req.url).pathname })
    );
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    await client.clustersList({ subscriptionId: SUB });
    const improved = await client.operationsList();
    expect(improved as unknown).toEqual({ path: "/providers/Microsoft.Kusto/operations" });
    expect(server.hits()).toBe(3);
  });
});

describe("502/503/504 transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and then succeeds`, async () => {
      const server = registry.mock((_req, hit) => (hit === 1 ? json({ down: true }, status) : json({ up: true })));
      const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
      const result = await client.clustersStart(scope);
      expect(result as unknown).toEqual({ up: true });
      expect(server.hits()).toBe(2);
    });
  }

  test("gives up after maxRetries and reports the final status", async () => {
    const server = registry.mock(() => raw("upstream unavailable", 503));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.clustersStop(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("upstream unavailable");
    }
    expect(server.hits()).toBe(3);
  });

  test("does not retry a plain 500", async () => {
    const server = registry.mock(() => json({ error: "boom" }, 500));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.clustersList({ subscriptionId: SUB })).rejects.toThrow("HTTP 500");
    expect(server.hits()).toBe(1);
  });

  test("recovers a flapping sequence 504 -> 502 -> 200", async () => {
    const sequence = [504, 502, 200];
    const server = registry.mock((_req, hit) => json({ attempt: hit }, sequence[hit - 1] ?? 200));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const result = await client.clustersListByResourceGroup({ subscriptionId: SUB, resourceGroupName: "rg" });
    expect(result as unknown).toEqual({ attempt: 3 });
    expect(server.hits()).toBe(3);
  });
});

describe("timeouts and aborts", () => {
  test("AbortController timeout aborts a hanging request", async () => {
    const server = registry.mock(async () => {
      await sleep(2000);
      return json({ late: true });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 40, maxRetries: 0 });
    const error = await client.clustersGet(scope).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(server.hits()).toBe(1);
  });

  test("a timeout is retried and can still succeed", async () => {
    const server = registry.mock(async (_req, hit) => {
      if (hit === 1) {
        await sleep(500);
      }
      return json({ done: true });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, timeoutMs: 60, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.databasesGet({ ...scope, databaseName: "db" });
    expect(result as unknown).toEqual({ done: true });
    expect(server.hits()).toBe(2);
  });

  test("caller signal pre-aborted stops before any request is sent", async () => {
    const server = registry.mock(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.clustersGet({ ...scope, signal: controller.signal })).rejects.toThrow();
    expect(server.hits()).toBe(0);
  });

  test("caller signal aborted mid-flight rejects promptly", async () => {
    const server = registry.mock(async () => {
      await sleep(1000);
      return json({});
    });
    const controller = new AbortController();
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0, timeoutMs: 5000 });
    setTimeout(() => controller.abort(), 20);
    const started = Date.now();
    await expect(client.clustersGet({ ...scope, signal: controller.signal })).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(900);
  });
});

describe("payload edge cases", () => {
  test("malformed JSON on a 200 response raises ApiError", async () => {
    const server = registry.mock(() => raw("{oops", 200, { "Content-Type": "application/json" }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response is kept as raw text", async () => {
    const server = registry.mock(() => raw("<html>bad gateway</html>", 400));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.clustersList({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 resolves to undefined", async () => {
    const server = registry.mock(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    await expect(client.databasesDelete({ ...scope, databaseName: "db" })).resolves.toBeUndefined();
  });

  test("202 accepted with an empty body resolves to undefined", async () => {
    const server = registry.mock(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    await expect(client.clustersStop(scope)).resolves.toBeUndefined();
  });

  test("truncated JSON body is rejected instead of silently accepted", async () => {
    const server = registry.mock(() => raw('{"value": [', 200));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.clustersList({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("a JSON null body is preserved", async () => {
    const server = registry.mock(() => raw("null", 200));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    await expect(client.clustersDiagnoseVirtualNetwork(scope)).resolves.toBeNull();
  });
});
