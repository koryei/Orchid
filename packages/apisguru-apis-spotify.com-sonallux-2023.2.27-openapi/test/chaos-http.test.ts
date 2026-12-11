import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";

/**
 * Stateful chaos mock HTTP server: every route changes behaviour per request, so retries,
 * backoff, timeouts and payload edge cases are exercised against a real socket.
 */

const hits: Record<string, number> = {};
const requestLog: { path: string; method: string; body: string | null; authorization: string | null }[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

function hit(key: string): number {
  const next = (hits[key] ?? 0) + 1;
  hits[key] = next;
  return next;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const path = url.pathname;
      const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
      requestLog.push({
        path,
        method: request.method,
        body,
        authorization: request.headers.get("Authorization"),
      });

      if (path === "/chaos/hang") {
        return new Promise<Response>(() => {});
      }
      if (path === "/chaos/slow-then-ok") {
        if (hit(path) === 1) {
          return new Promise<Response>((resolve) => {
            setTimeout(() => resolve(json({ late: true })), 5_000);
          });
        }
        return json({ recovered: true });
      }
      if (path === "/chaos/rate-limit-once") {
        return hit(path) === 1 ? json({ error: { status: 429 } }, 429, { "Retry-After": "0" }) : json({ ok: true });
      }
      if (path === "/chaos/rate-limit-no-header") {
        return hit(path) === 1 ? json({ error: { status: 429 } }, 429) : json({ ok: true });
      }
      if (path === "/chaos/rate-limit-always") {
        hit(path);
        return json({ error: { status: 429 } }, 429, { "Retry-After": "0" });
      }
      if (path === "/chaos/bad-gateway-once") {
        return hit(path) === 1 ? json({ error: { status: 502 } }, 502) : json({ ok: true });
      }
      if (path === "/chaos/service-unavailable-once") {
        return hit(path) === 1 ? json({ error: { status: 503 } }, 503) : json({ ok: true });
      }
      if (path === "/chaos/gateway-timeout-once") {
        return hit(path) === 1 ? json({ error: { status: 504 } }, 504) : json({ ok: true });
      }
      if (path === "/chaos/outage-always") {
        hit(path);
        return json({ error: { status: 503 } }, 503);
      }
      if (path === "/chaos/sequence") {
        const attempt = hit(path);
        if (attempt === 1) return json({ error: { status: 429 } }, 429, { "Retry-After": "0" });
        if (attempt === 2) return json({ error: { status: 502 } }, 502);
        if (attempt === 3) return json({ error: { status: 504 } }, 504);
        return json({ ok: true, attempts: attempt });
      }
      if (path === "/chaos/malformed-json") {
        return new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (path === "/chaos/malformed-error") {
        return new Response("{not-json", { status: 400, headers: { "Content-Type": "application/json" } });
      }
      if (path === "/chaos/no-content") {
        return new Response(null, { status: 204 });
      }
      if (path === "/chaos/empty-200") {
        return new Response("", { status: 200 });
      }
      if (path === "/chaos/oversized") {
        return json({ blob: "x".repeat(8_192) });
      }
      if (path === "/chaos/retry-body") {
        return hit(path) === 1 ? json({ error: { status: 503 } }, 503) : json({ echoed: body });
      }
      if (path === "/chaos/unauthorized") {
        hit(path);
        return json({ error: { status: 401, message: "expired" } }, 401);
      }
      if (path === "/me/player/devices") {
        return hit(path) === 1
          ? json({ error: { status: 429 } }, 429, { "Retry-After": "0" })
          : json({ devices: [{ id: "device-1", is_active: true }] });
      }
      return json({ ok: true });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(
  options: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number; maxResponseBytes?: number } = {}
) {
  return new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2, timeoutMs: 2_000, ...options });
}

describe("chaos: rate limiting and Retry-After", () => {
  test("429 with Retry-After is retried once and then succeeds", async () => {
    const result = await client().send({ method: "GET", path: "/chaos/rate-limit-once" });
    expect(result).toEqual({ ok: true });
    expect(hits["/chaos/rate-limit-once"]).toBe(2);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const result = await client({ baseDelayMs: 1 }).send({ method: "GET", path: "/chaos/rate-limit-no-header" });
    expect(result).toEqual({ ok: true });
    expect(hits["/chaos/rate-limit-no-header"]).toBe(2);
  });

  test("exhausted 429 retries surface an ApiError with status 429", async () => {
    const error = await client({ maxRetries: 3 })
      .send({ method: "GET", path: "/chaos/rate-limit-always" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { status: 429 } });
    }
    expect(hits["/chaos/rate-limit-always"]).toBe(4);
  });

  test("429 is retried for a typed SDK operation too", async () => {
    const result = await client().getAUsersAvailableDevices();
    expect(result).toEqual({ devices: [{ id: "device-1", is_active: true }] });
    expect(hits["/me/player/devices"]).toBe(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("502 is retried and then succeeds", async () => {
    await expect(client().send({ method: "GET", path: "/chaos/bad-gateway-once" })).resolves.toEqual({ ok: true });
  });

  test("503 is retried and then succeeds", async () => {
    await expect(client().send({ method: "GET", path: "/chaos/service-unavailable-once" })).resolves.toEqual({
      ok: true,
    });
  });

  test("504 is retried and then succeeds", async () => {
    await expect(client().send({ method: "GET", path: "/chaos/gateway-timeout-once" })).resolves.toEqual({ ok: true });
  });

  test("a 429/502/504 sequence recovers within the retry budget", async () => {
    const result = await client({ maxRetries: 3 }).send({ method: "GET", path: "/chaos/sequence" });
    expect(result).toEqual({ ok: true, attempts: 4 });
  });

  test("a persistent outage is retried exactly maxRetries + 1 times and then throws", async () => {
    const error = await client({ maxRetries: 2 })
      .send({ method: "GET", path: "/chaos/outage-always" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(hits["/chaos/outage-always"]).toBe(3);
  });

  test("retries preserve the HTTP method and JSON body", async () => {
    const result = await client().send({
      method: "PUT",
      path: "/chaos/retry-body",
      body: { ids: ["a", "b"] },
    });
    expect(result).toEqual({ echoed: JSON.stringify({ ids: ["a", "b"] }) });
    const attempts = requestLog.filter((entry) => entry.path === "/chaos/retry-body");
    expect(attempts).toHaveLength(2);
    expect(attempts.every((entry) => entry.method === "PUT")).toBe(true);
    expect(attempts.map((entry) => entry.body)).toEqual(['{"ids":["a","b"]}', '{"ids":["a","b"]}']);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const error = await client({ timeoutMs: 25, maxRetries: 0 })
      .send({ method: "GET", path: "/chaos/hang" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
  });

  test("a timeout is retried so a slow first attempt can still succeed", async () => {
    const result = await client({ timeoutMs: 50, maxRetries: 1 }).send({ method: "GET", path: "/chaos/slow-then-ok" });
    expect(result).toEqual({ recovered: true });
    expect(hits["/chaos/slow-then-ok"]).toBe(2);
  });

  test("the caller AbortSignal cancels an in-flight request", async () => {
    const controller = new AbortController();
    const pending = client({ maxRetries: 0 }).send({
      method: "GET",
      path: "/chaos/hang",
      options: { signal: controller.signal },
    });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });

  test("an already aborted signal fails without waiting for the timeout", async () => {
    const controller = new AbortController();
    controller.abort();
    const started = Date.now();
    await expect(
      client({ maxRetries: 0, timeoutMs: 5_000 }).send({
        method: "GET",
        path: "/chaos/hang",
        options: { signal: controller.signal },
      })
    ).rejects.toBeDefined();
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    await expect(client({ maxRetries: 0 }).send({ method: "GET", path: "/chaos/malformed-json" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("malformed JSON on an error response is kept as the error body", async () => {
    const error = await client({ maxRetries: 0 })
      .send({ method: "GET", path: "/chaos/malformed-error" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("{not-json");
    }
  });

  test("204 No Content resolves to undefined", async () => {
    await expect(client().send({ method: "DELETE", path: "/chaos/no-content" })).resolves.toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    await expect(client().send({ method: "GET", path: "/chaos/empty-200" })).resolves.toBeUndefined();
  });

  test("oversized response bodies are rejected before parsing", async () => {
    const error = await client({ maxResponseBytes: 256 })
      .send({ method: "GET", path: "/chaos/oversized" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Response body exceeds");
    }
  });

  test("401 without a refresh handler is not retried", async () => {
    const error = await client({ maxRetries: 3 })
      .send({ method: "GET", path: "/chaos/unauthorized" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(hits["/chaos/unauthorized"]).toBe(1);
  });
});
