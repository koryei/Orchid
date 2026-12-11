import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { MAX_RETRY_AFTER_MS, MuxApiError, MuxClient } from "../src/client";

/**
 * Stateful chaos mock: a real local HTTP server whose behaviour changes per
 * request, so retry, backoff, timeout and refresh logic is exercised over a real
 * socket instead of a stubbed fetch.
 */
interface ChaosState {
  hits: Map<string, number>;
  auth: string[];
  hashes: string[];
}

const state: ChaosState = { hits: new Map(), auth: [], hashes: [] };

const hit = (key: string): number => {
  const next = (state.hits.get(key) ?? 0) + 1;
  state.hits.set(key, next);
  return next;
};

function json(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json", ...headers } });
}

/** Wraps a responder as a fetch-compatible function (the transport only calls it). */
function asFetch(responder: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>): typeof globalThis.fetch {
  return responder as unknown as typeof globalThis.fetch;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const path = new URL(request.url).pathname;
      state.auth.push(request.headers.get("Authorization") ?? "");
      state.hashes.push(request.headers.get("X-Request-Hash") ?? "");
      if (path === "/rate") {
        const n = hit(path);
        return n === 1 ? json(429, { error: "rate limited" }, { "Retry-After": "0.05" }) : json(200, { ok: true, n });
      }
      if (path === "/limited") {
        hit(path);
        return json(429, { error: "still limited" }, { "Retry-After": "0.01" });
      }
      if (path === "/outage") {
        const n = hit(path);
        if (n === 1) return json(502, { error: "bad gateway" });
        if (n === 2) return json(503, { error: "unavailable" });
        if (n === 3) return json(504, { error: "gateway timeout" });
        return json(200, { recovered: true });
      }
      if (path === "/down") {
        hit(path);
        return json(503, { error: "unavailable" }, { "Retry-After": "0" });
      }
      if (path === "/hang") {
        hit(path);
        await Bun.sleep(300);
        return json(200, { late: true });
      }
      if (path === "/malformed") {
        hit(path);
        return new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (path === "/malformed-error") {
        hit(path);
        return new Response("<html>boom</html>", { status: 500, headers: { "Content-Type": "text/html" } });
      }
      if (path === "/empty") {
        hit(path);
        return new Response(null, { status: 204 });
      }
      if (path === "/blank") {
        hit(path);
        return new Response("", { status: 200 });
      }
      if (path === "/auth") {
        hit(path);
        return json(200, { ok: true });
      }
      return json(404, { error: "unknown path" });
    },
  });
  baseUrl = new URL(String(server.url)).origin;
});

afterAll(() => {
  server.stop(true);
});

beforeEach(() => {
  state.hits.clear();
  state.auth.length = 0;
  state.hashes.length = 0;
});

function client(extra: Partial<ConstructorParameters<typeof MuxClient>[0]> = {}): MuxClient {
  return new MuxClient({
    baseUrl,
    tokenId: "token-id",
    tokenSecret: "token-secret",
    maxRetries: 3,
    baseDelayMs: 1,
    timeoutMs: 2000,
    ...extra,
  });
}

const hits = (path: string): number => state.hits.get(path) ?? 0;

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 after the Retry-After delay and succeeds", async () => {
    const started = Date.now();
    const result = await client().request("GET", "/rate");
    expect(result).toEqual({ ok: true, n: 2 });
    expect(hits("/rate")).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(40);
  });

  test("gives up on a persistent 429 after maxRetries and surfaces the status", async () => {
    const err = await client({ maxRetries: 2 }).request("GET", "/limited").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(MuxApiError);
    expect((err as MuxApiError).status).toBe(429);
    expect((err as MuxApiError).retryAfterMs).toBe(10);
    expect(hits("/limited")).toBe(3);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502 then a 503 then a 504 and finally recovers", async () => {
    const result = await client().request("GET", "/outage");
    expect(result).toEqual({ recovered: true });
    expect(hits("/outage")).toBe(4);
  });

  test("exhausts retries on a permanently unavailable upstream", async () => {
    const err = await client({ maxRetries: 1 }).request("GET", "/down").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(MuxApiError);
    expect((err as MuxApiError).status).toBe(503);
    expect(hits("/down")).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request through AbortController", async () => {
    const started = Date.now();
    const err = await client({ timeoutMs: 20, maxRetries: 0 }).request("GET", "/hang").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as MuxApiError).status).toBeUndefined();
    expect(Date.now() - started).toBeLessThan(250);
  });

  test("retries a timed-out attempt until the retry budget is spent", async () => {
    const err = await client({ timeoutMs: 15, maxRetries: 1 }).request("GET", "/hang").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(hits("/hang")).toBe(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects a 200 response whose body is not valid JSON", async () => {
    const err = await client({ maxRetries: 0 }).request("GET", "/malformed").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(MuxApiError);
    expect((err as MuxApiError).body).toBe("{not-json");
  });

  test("keeps a non-JSON error body as text", async () => {
    const err = await client({ maxRetries: 0 }).request("GET", "/malformed-error").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(MuxApiError);
    expect((err as MuxApiError).status).toBe(500);
    expect((err as MuxApiError).body).toBe("<html>boom</html>");
  });

  test("resolves an empty 204 No Content response to undefined", async () => {
    await expect(client().request("DELETE", "/empty")).resolves.toBeUndefined();
    expect(hits("/empty")).toBe(1);
  });

  test("resolves an empty 200 body to undefined", async () => {
    await expect(client().request("GET", "/blank")).resolves.toBeUndefined();
  });
});

describe("chaos: OAuth refresh races", () => {
  test("a burst of concurrent requests performs exactly one refresh", async () => {
    let refreshes = 0;
    const racing = new MuxClient({
      baseUrl,
      maxRetries: 0,
      getCredentials: async () => {
        refreshes += 1;
        await Bun.sleep(5);
        return { tokenId: "race-id", tokenSecret: "race-secret" };
      },
    });
    await Promise.all(Array.from({ length: 16 }, () => racing.request("GET", "/auth")));
    expect(refreshes).toBe(1);
    expect(hits("/auth")).toBe(16);
    expect(new Set(state.auth).size).toBe(1);
    expect(state.auth[0]).toBe(`Basic ${btoa("race-id:race-secret")}`);
  });

  test("a failed refresh is not cached and the next request retries it", async () => {
    let attempts = 0;
    const flaky = new MuxClient({
      baseUrl,
      maxRetries: 0,
      getCredentials: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh failed");
        return { tokenId: "after-id", tokenSecret: "after-secret" };
      },
    });
    await expect(flaky.request("GET", "/auth")).rejects.toThrow("refresh failed");
    expect(hits("/auth")).toBe(0);
    await expect(flaky.request("GET", "/auth")).resolves.toEqual({ ok: true });
    expect(attempts).toBe(2);
    expect(hits("/auth")).toBe(1);
    expect(state.auth[0]).toBe(`Basic ${btoa("after-id:after-secret")}`);
  });

  test("credentials are resolved once per logical request, not once per retry", async () => {
    let refreshes = 0;
    const retrying = new MuxClient({
      baseUrl,
      maxRetries: 3,
      baseDelayMs: 1,
      getCredentials: () => {
        refreshes += 1;
        return { tokenId: "retry-id", tokenSecret: "retry-secret" };
      },
    });
    await retrying.request("GET", "/outage");
    expect(hits("/outage")).toBe(4);
    expect(refreshes).toBe(1);
  });

  test("sends no Authorization header when no credentials are available", async () => {
    const anonymous = new MuxClient({ baseUrl, maxRetries: 0 });
    await anonymous.request("GET", "/auth");
    expect(state.auth[0]).toBe("");
  });

  test("keeps the Authorization header intact across header guards", async () => {
    const guarded = new MuxClient({
      baseUrl,
      maxRetries: 0,
      tokenId: "id with spaces",
      tokenSecret: "secret:with:colons",
      headers: { "X-Request-Hash": "abc123" },
    });
    await guarded.request("GET", "/auth");
    expect(state.auth[0]).toBe(`Basic ${btoa("id with spaces:secret:with:colons")}`);
    expect(state.hashes[0]).toBe("abc123");
  });
});

describe("chaos: retry accounting", () => {
  test("never retries a 4xx other than 429", async () => {
    const err = await client().request("GET", "/missing").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(MuxApiError);
    expect((err as MuxApiError).status).toBe(404);
  });

  test("clamps an absurd Retry-After to the maximum backoff", async () => {
    let calls = 0;
    const capped = new MuxClient({
      baseUrl,
      tokenId: "token-id",
      tokenSecret: "token-secret",
      maxRetries: 0,
      fetch: asFetch(async () => {
        calls += 1;
        return json(429, {}, { "Retry-After": "86400" });
      }),
    });
    const err = await capped.request("GET", "/auth").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(MuxApiError);
    expect((err as MuxApiError).retryAfterMs).toBe(MAX_RETRY_AFTER_MS);
    expect(calls).toBe(1);
  });

  test("uses linear backoff when a 429 carries no Retry-After header", async () => {
    let calls = 0;
    const backoff = new MuxClient({
      baseUrl,
      tokenId: "token-id",
      tokenSecret: "token-secret",
      maxRetries: 2,
      baseDelayMs: 2,
      fetch: asFetch(async () => {
        calls += 1;
        return json(429, { n: calls });
      }),
    });
    const err = await backoff.request("GET", "/auth").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(MuxApiError);
    expect((err as MuxApiError).retryAfterMs).toBeUndefined();
    expect(calls).toBe(3);
  });
});
