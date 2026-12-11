import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
  signal: AbortSignal | null;
}

type Step = (init: RequestInit | undefined) => Response | Promise<Response>;

/** Fetch mock whose behaviour changes per request, like a stateful server. */
function statefulFetch(steps: readonly Step[]): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const index = calls.length;
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      signal: init?.signal ?? null,
    });
    const step = steps[index];
    if (step === undefined) {
      throw new Error(`unexpected extra request #${index + 1}`);
    }
    return step(init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status: number): Response {
  return new Response(null, { status });
}

function raw(text: string, status = 200): Response {
  return new Response(text, { status });
}

/** A request that never settles until the client aborts it. */
function hang(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (signal === null || signal === undefined) {
      reject(new Error("missing signal"));
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds and then succeeds", async () => {
    const { fetch, calls } = statefulFetch([
      () => json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }),
      () => json({ status: "UP" }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getHeartbeat()).resolves.toEqual({ status: "UP" });
    expect(calls).toHaveLength(2);
  });

  test("Retry-After takes precedence over the configured base delay", async () => {
    const { fetch, calls } = statefulFetch([
      () => json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }),
      () => json({ status: "UP" }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 5_000 });
    const started = Date.now();
    await client.getHeartbeat();
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(calls).toHaveLength(2);
  });

  test("parses an HTTP-date Retry-After header", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = statefulFetch([
      () => json({ error: { message: "slow down" } }, 429, { "Retry-After": past }),
      () => json({ status: "UP" }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 5_000 });
    const started = Date.now();
    await client.getHeartbeat();
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(calls).toHaveLength(2);
  });

  test("falls back to exponential backoff for a malformed Retry-After", async () => {
    const { fetch, calls } = statefulFetch([
      () => json({ error: { message: "slow down" } }, 429, { "Retry-After": "soon" }),
      () => json({ status: "UP" }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getHeartbeat()).resolves.toEqual({ status: "UP" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError 429 with the parsed error body when retries run out", async () => {
    const { fetch, calls } = statefulFetch([
      () => json({ error: { code: 1042, message: "too many" } }, 429, { "Retry-After": "0" }),
      () => json({ error: { code: 1042, message: "too many" } }, 429, { "Retry-After": "0" }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getCerts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: 1042, message: "too many" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 429 when maxRetries is zero", async () => {
    const { fetch, calls } = statefulFetch([
      () => json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getHeartbeat()).rejects.toThrow("HTTP 429");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries a 502 gateway error and then succeeds", async () => {
    const { fetch, calls } = statefulFetch([() => raw("bad gateway", 502), () => json({ keys: [] })]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getCerts()).resolves.toEqual({ keys: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then 504 before succeeding", async () => {
    const { fetch, calls } = statefulFetch([
      () => json({ error: { message: "unavailable" } }, 503),
      () => json({ error: { message: "timeout" } }, 504),
      () => json({ status: "UP" }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getHeartbeat()).resolves.toEqual({ status: "UP" });
    expect(calls).toHaveLength(3);
  });

  test("surfaces ApiError 504 after the outage persists", async () => {
    const { fetch, calls } = statefulFetch([
      () => json({ error: { message: "timeout" } }, 504),
      () => json({ error: { message: "timeout" } }, 504),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getHeartbeat().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 500 internal error", async () => {
    const { fetch, calls } = statefulFetch([() => json({ error: { message: "boom" } }, 500), () => json({})]);
    const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getCerts()).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("retries a transport failure and then succeeds", async () => {
    const { fetch, calls } = statefulFetch([
      () => {
        throw new TypeError("fetch failed");
      },
      () => json({ status: "UP" }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getHeartbeat()).resolves.toEqual({ status: "UP" });
    expect(calls).toHaveLength(2);
  });

  test("rethrows the transport error once retries are exhausted", async () => {
    const { fetch, calls } = statefulFetch([
      () => {
        throw new TypeError("fetch failed");
      },
      () => {
        throw new TypeError("fetch failed");
      },
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getHeartbeat()).rejects.toThrow("fetch failed");
    expect(calls).toHaveLength(2);
  });

  test("rides through a mixed 503, 429 and 200 sequence", async () => {
    const { fetch, calls } = statefulFetch([
      () => json({ error: { message: "unavailable" } }, 503),
      () => json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }),
      () => json({ status: "UP" }),
    ]);
    const client = createClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getHeartbeat()).resolves.toEqual({ status: "UP" });
    expect(calls).toHaveLength(3);
  });
});
