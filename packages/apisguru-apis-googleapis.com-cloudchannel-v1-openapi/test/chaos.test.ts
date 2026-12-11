import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, CloudChannelClient, type FetchLike } from "../src/client";
import { startChaosServer } from "./chaos-server";

const server = startChaosServer();
afterAll(() => {
  server.stop();
});

const passthrough: FetchLike = (input, init) => fetch(input, init);

function client(options: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number; accessToken?: string } = {}) {
  return new CloudChannelClient({
    baseUrl: server.url,
    fetch: passthrough,
    maxRetries: options.maxRetries ?? 2,
    baseDelayMs: options.baseDelayMs ?? 1,
    timeoutMs: options.timeoutMs ?? 5_000,
    accessToken: options.accessToken,
  });
}

beforeEach(() => {
  server.reset();
});

describe("chaos: 429 rate limiting and Retry-After", () => {
  test("retries a 429 and then succeeds", async () => {
    server.script({ kind: "json", status: 429, body: { error: "rate" }, headers: { "Retry-After": "0" } });
    const result = await client().listProducts();
    expect(result).toEqual({ ok: true });
    expect(server.hits).toBe(2);
  });

  test("honours a fractional Retry-After header before retrying", async () => {
    server.script({ kind: "json", status: 429, body: { error: "rate" }, headers: { "Retry-After": "0.08" } });
    const started = Date.now();
    await client().listProducts();
    expect(Date.now() - started).toBeGreaterThanOrEqual(60);
    expect(server.hits).toBe(2);
  });

  test("falls back to linear backoff when Retry-After is not a number", async () => {
    server.script({ kind: "json", status: 429, body: { error: "rate" }, headers: { "Retry-After": "soon" } });
    await client({ baseDelayMs: 2 }).listProducts();
    expect(server.hits).toBe(2);
  });

  test("surfaces ApiError 429 once retries are exhausted", async () => {
    server.always({ kind: "json", status: 429, body: { error: "quotaExceeded" }, headers: { "Retry-After": "0" } });
    const error = await client({ maxRetries: 2 }).listProducts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: "quotaExceeded" });
    }
    expect(server.hits).toBe(3);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries a 502 and then succeeds", async () => {
    server.script({ kind: "json", status: 502, body: { error: "bad gateway" } });
    await client().listOffers({ parent: "accounts/A1" });
    expect(server.hits).toBe(2);
  });

  test("rides out a 503 followed by a 504", async () => {
    server.script(
      { kind: "json", status: 503, body: { error: "unavailable" } },
      { kind: "json", status: 504, body: { error: "gateway timeout" } }
    );
    const result = await client({ maxRetries: 2 }).listCustomers({ parent: "accounts/A1" });
    expect(result).toEqual({ ok: true });
    expect(server.hits).toBe(3);
  });

  test("surfaces ApiError 504 after exhausting retries", async () => {
    server.always({ kind: "json", status: 504, body: { error: "timeout upstream" } });
    const error = await client({ maxRetries: 1 }).listReports({ parent: "accounts/A1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(server.hits).toBe(2);
  });

  test("does not retry non-retryable 500 responses", async () => {
    server.always({ kind: "json", status: 500, body: { error: "boom" } });
    await expect(client({ maxRetries: 3 }).listSkuGroups({ parent: "accounts/A1" })).rejects.toThrow("HTTP 500");
    expect(server.hits).toBe(1);
  });

  test("grows the backoff delay between attempts", async () => {
    server.always({ kind: "json", status: 503, body: { error: "down" } });
    const started = Date.now();
    await client({ maxRetries: 2, baseDelayMs: 25 }).listProducts().catch(() => undefined);
    expect(Date.now() - started).toBeGreaterThanOrEqual(60);
    expect(server.hits).toBe(3);
  });

  test("keeps a mixed 429, 503, 200 sequence stateful across one call", async () => {
    server.script(
      { kind: "json", status: 429, body: { error: "rate" }, headers: { "Retry-After": "0" } },
      { kind: "json", status: 503, body: { error: "down" } },
      { kind: "json", status: 200, body: { products: [{ name: "products/p1" }] } }
    );
    const result = await client({ maxRetries: 2 }).listProducts({ pageSize: 5 });
    expect(result).toEqual({ products: [{ name: "products/p1" }] });
    expect(server.hits).toBe(3);
    expect(server.requests.every((request) => request.path === "/v1/products")).toBe(true);
    expect(server.requests.every((request) => request.search === "?pageSize=5")).toBe(true);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request via the timeout and does not retry the abort", async () => {
    server.always({ kind: "hang" });
    const started = Date.now();
    await expect(client({ timeoutMs: 40, maxRetries: 2 }).listProducts()).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(server.hits).toBe(1);
  });

  test("aborts an in-flight request through the caller signal", async () => {
    server.always({ kind: "hang" });
    const controller = new AbortController();
    const pending = client().listProducts({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
    expect(server.hits).toBe(1);
  });

  test("rejects immediately when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(client().listProducts({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(server.hits).toBe(0);
  });

  test("stops retrying once the caller aborts during backoff", async () => {
    server.always({ kind: "json", status: 503, body: { error: "down" } });
    const controller = new AbortController();
    const pending = client({ maxRetries: 5, baseDelayMs: 80 }).listProducts({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
    expect(server.hits).toBe(1);
  });
});

describe("chaos: malformed, truncated and empty bodies", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    server.script({ kind: "text", status: 200, body: "{not-json" });
    await expect(client().listSkuGroups({ parent: "accounts/A1" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects a truncated JSON body", async () => {
    server.script({ kind: "text", status: 200, body: '{"products":[{"name":"products/p1"' });
    const error = await client().listProducts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON response");
    }
  });

  test("resolves undefined for an empty 204 response", async () => {
    server.script({ kind: "empty", status: 204 });
    await expect(client().deleteOperation({ name: "accounts/A1/customers/C1" })).resolves.toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("resolves undefined for an empty 200 body", async () => {
    server.script({ kind: "empty", status: 200 });
    await expect(client().listProducts()).resolves.toBeUndefined();
  });

  test("retries a non-JSON 502 body and then reports the text payload", async () => {
    server.always({ kind: "text", status: 502, body: "<html>bad gateway</html>" });
    const error = await client({ maxRetries: 1 }).listProducts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
    expect(server.hits).toBe(2);
  });

  test("summarises a structured error body in the message", async () => {
    server.always({ kind: "json", status: 403, body: { error: { message: "permission denied" } } });
    const error = await client({ maxRetries: 0 }).listProducts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("HTTP 403");
      expect(error.message).toContain("permission denied");
    }
  });

  test("rejects an unsupported HTTP verb before any request is sent", async () => {
    await expect(client().call("BREW", "/v1/products")).rejects.toThrow("Unsupported HTTP method");
    expect(server.hits).toBe(0);
  });
});
