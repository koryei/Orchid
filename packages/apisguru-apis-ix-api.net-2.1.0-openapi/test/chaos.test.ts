import { describe, expect, test } from "bun:test";
import { ApiError, IxApiClient, TimeoutError, type Json } from "../src/client";
import {
  delay,
  empty,
  hang,
  json,
  mockFetch,
  rejection,
  socketReset,
  text,
} from "./chaos-helpers";

const fast = { baseDelayMs: 1, maxRetryDelayMs: 20 } as const;

function statusOf(error: unknown): number {
  return error instanceof ApiError ? error.status : -1;
}

describe("chaos: 429 rate limiting", () => {
  test("retries 429 with Retry-After seconds and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "Throttled" }, 429, { "Retry-After": "0" }) : json([{ id: "1" }])
    );
    const client = new IxApiClient({ fetch, maxRetries: 2, ...fast });
    const started = performance.now();
    const result = await client.accountsList();
    expect(result).toEqual([{ id: "1" }]);
    expect(calls).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(2_000);
  });

  test("honours an HTTP-date Retry-After header instead of hammering the server", async () => {
    const future = new Date(Date.now() + 60_000).toUTCString();
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "Throttled" }, 429, { "Retry-After": future }) : json({ ok: true })
    );
    const client = new IxApiClient({ fetch, maxRetries: 1, baseDelayMs: 1, maxRetryDelayMs: 15 });
    const started = performance.now();
    const result = await client.apiHealthRead();
    const elapsed = performance.now() - started;
    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(10);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("surfaces the 429 problem document once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ type: "limit", title: "Too many requests" }, 429, { "Retry-After": "0" })
    );
    const client = new IxApiClient({ fetch, maxRetries: 2, ...fast });
    const error = await rejection(client.accountsList());
    expect(statusOf(error)).toBe(429);
    expect((error as ApiError).body).toEqual({ type: "limit", title: "Too many requests" });
    expect(calls).toHaveLength(3);
  });

  test("caps a hostile Retry-After value at the configured maximum", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "Throttled" }, 429, { "Retry-After": "86400" }) : json({ ok: true })
    );
    const client = new IxApiClient({ fetch, maxRetries: 1, baseDelayMs: 1, maxRetryDelayMs: 5 });
    const started = performance.now();
    await expect(client.apiHealthRead()).resolves.toEqual({ ok: true });
    expect(performance.now() - started).toBeLessThan(1_000);
  });
});

describe("chaos: transient outages", () => {
  test("retries every 502/503/504 in sequence before recovering", async () => {
    const sequence = [502, 503, 504];
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      const status = sequence[call - 1];
      return status === undefined ? json({ status: "pass" }) : json({ title: `outage ${status}` }, status);
    });
    const client = new IxApiClient({ fetch, maxRetries: 3, ...fast });
    await expect(client.apiHealthRead()).resolves.toEqual({ status: "pass" });
    expect(calls).toHaveLength(4);
  });

  test("a 502 gateway failure that never recovers ends as ApiError(502)", async () => {
    const { fetch, calls } = mockFetch(() => text("<html>bad gateway</html>", 502));
    const client = new IxApiClient({ fetch, maxRetries: 1, ...fast });
    const error = await rejection(client.accountsList());
    expect(statusOf(error)).toBe(502);
    expect((error as ApiError).body).toBe("<html>bad gateway</html>");
    expect(calls).toHaveLength(2);
  });

  test("retries a reset socket and succeeds on the next connection", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? socketReset() : json({ id: "IX:Account:1" })
    );
    const client = new IxApiClient({ fetch, maxRetries: 2, ...fast });
    await expect(client.accountsRead("IX:Account:1")).resolves.toEqual({ id: "IX:Account:1" });
    expect(calls).toHaveLength(2);
  });

  test("gives up on a permanent network failure with a scrubbed message", async () => {
    const { fetch, calls } = mockFetch(() => socketReset());
    const client = new IxApiClient({ fetch, maxRetries: 1, accessToken: "secret-token", ...fast });
    const error = await rejection(client.accountsList());
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain("secret-token");
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 500 that is not in the retryable set", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "boom" }, 500));
    const client = new IxApiClient({ fetch, maxRetries: 3, ...fast });
    const error = await rejection(client.accountsList());
    expect(statusOf(error)).toBe(500);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server trips the per-attempt timeout", async () => {
    const { fetch, calls } = mockFetch((url, init) => hang(url, init));
    const client = new IxApiClient({ fetch, timeoutMs: 20, maxRetries: 0 });
    const started = performance.now();
    const error = await rejection(client.accountsList());
    const elapsed = performance.now() - started;
    expect(error instanceof TimeoutError).toBe(true);
    expect((error as Error).name).toBe("TimeoutError");
    expect(elapsed).toBeLessThan(1_000);
    expect(calls).toHaveLength(1);
  });

  test("a timeout is retried and can then succeed", async () => {
    const { fetch, calls } = mockFetch((url, init, call) =>
      call === 1 ? hang(url, init) : json({ ok: true })
    );
    const client = new IxApiClient({ fetch, timeoutMs: 20, maxRetries: 1, ...fast });
    await expect(client.apiHealthRead()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("a caller abort during the request rejects with AbortError", async () => {
    const { fetch } = mockFetch((url, init) => hang(url, init));
    const client = new IxApiClient({ fetch, timeoutMs: 5_000, maxRetries: 2 });
    const controller = new AbortController();
    const pending = client.accountsList(undefined, controller.signal);
    setTimeout(() => controller.abort(), 5);
    const error = await rejection(pending);
    expect((error as Error).name).toBe("AbortError");
  });

  test("aborting during the retry backoff stops immediately", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "down" }, 503));
    const client = new IxApiClient({ fetch, maxRetries: 2, baseDelayMs: 5_000, maxRetryDelayMs: 5_000 });
    const controller = new AbortController();
    const pending = client.accountsList(undefined, controller.signal);
    await delay(10);
    const started = performance.now();
    controller.abort();
    const error = await rejection(pending);
    expect((error as Error).name).toBe("AbortError");
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(calls).toHaveLength(1);
  });

  test("an already aborted signal never reaches the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new IxApiClient({ fetch });
    const controller = new AbortController();
    controller.abort();
    const error = await rejection(client.accountsList(undefined, controller.signal));
    expect((error as Error).name).toBe("AbortError");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: payload edge cases", () => {
  test("an empty 204 body yields null instead of a parse failure", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new IxApiClient({ fetch });
    const result = await client.accountsDestroy("42");
    expect(result).toBeNull();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("a 200 with a truncated JSON body is rejected as malformed", async () => {
    const { fetch } = mockFetch(() => text('{"id": "IX:Ac', 200));
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    const error = await rejection(client.accountsRead("1"));
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).message).toBe("Malformed JSON response");
    expect((error as ApiError).status).toBe(200);
  });

  test("malformed JSON on an error status is kept as raw text", async () => {
    const { fetch } = mockFetch(() => text("upstream exploded", 400));
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    const error = await rejection(client.accountsRead("1"));
    expect(statusOf(error)).toBe(400);
    expect((error as ApiError).body).toBe("upstream exploded");
  });

  test("a JSON null body is preserved as null", async () => {
    const { fetch } = mockFetch(() => text("null", 200));
    const client = new IxApiClient({ fetch });
    await expect(client.apiHealthRead()).resolves.toBeNull();
  });

  test("nested JSON documents round-trip unchanged", async () => {
    const payload = { a: [1, { b: "c" }], d: null } as Json;
    const { fetch } = mockFetch(() => json(payload));
    const client = new IxApiClient({ fetch });
    await expect(client.apiImplementationRead()).resolves.toEqual(payload);
  });

  test("a retried request keeps its body and method intact", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "down" }, 503) : json({ id: "IX:Account:9" }, 201)
    );
    const client = new IxApiClient({ fetch, maxRetries: 1, ...fast });
    await client.accountsCreate({ name: "Moonpeer" });
    expect(calls).toHaveLength(2);
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.body).toBe('{"name":"Moonpeer"}');
  });
});
