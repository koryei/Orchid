import { describe, expect, test } from "bun:test";
import { ConfigCatApiError } from "../src/client";
import {
  emptyResponse,
  hangResponse,
  jsonResponse,
  makeClient,
  mockTransport,
  textResponse,
} from "./chaos-support";

describe("chaos: rate limiting and Retry-After", () => {
  test("retries a 429 with Retry-After seconds until the limit clears", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index < 2 ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getMe()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(3);
  });

  test("caps an absurd Retry-After instead of sleeping for hours", async () => {
    const { fetch } = mockTransport(() => jsonResponse(429, {}, { "Retry-After": "3600" }));
    const client = makeClient(fetch, { maxRetries: 0, baseDelayMs: 1 });
    const error = (await client.getMe().catch((err: unknown) => err)) as ConfigCatApiError;
    expect(error).toBeInstanceOf(ConfigCatApiError);
    expect(error.retryAfterMs).toBe(5000);
  });

  test("exposes the parsed Retry-After as milliseconds on the error", async () => {
    const { fetch } = mockTransport(() => jsonResponse(429, {}, { "Retry-After": "2" }));
    const client = makeClient(fetch, { maxRetries: 0, baseDelayMs: 1 });
    const error = (await client.getMe().catch((err: unknown) => err)) as ConfigCatApiError;
    expect(error.retryAfterMs).toBe(2000);
  });

  test("exhausts retries and surfaces the final 429 as ConfigCatApiError", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(429, { message: "quota" }, { "Retry-After": "0" }));
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const error = await client.getProducts().catch((err: unknown) => err);
    expect(error instanceof ConfigCatApiError).toBe(true);
    expect((error as ConfigCatApiError).status).toBe(429);
    expect(calls).toHaveLength(3);
  });

  test("ignores a non-numeric Retry-After header and falls back to backoff", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, {}, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }) : jsonResponse(200, [])
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getSegments("p-1")).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 400 client error", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(400, { message: "bad request" }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getConfig("bad-id")).rejects.toThrow(/HTTP 400/);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: transient outages", () => {
  test("retries 502 then 503 then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) => {
      if (index === 0) return jsonResponse(502, { message: "bad gateway" });
      if (index === 1) return jsonResponse(503, { message: "unavailable" });
      return jsonResponse(200, { productId: "p-1" });
    });
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getProduct("p-1")).resolves.toEqual({ productId: "p-1" });
    expect(calls).toHaveLength(3);
  });

  test("retries a 504 gateway timeout", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(504, {}) : jsonResponse(200, { environmentId: "env-1" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getEnvironment("env-1")).resolves.toEqual({ environmentId: "env-1" });
    expect(calls).toHaveLength(2);
  });

  test("gives up after maxRetries on a permanent 503", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(503, { message: "down" }));
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const error = await client.getOrganizations().catch((err: unknown) => err);
    expect((error as ConfigCatApiError).status).toBe(503);
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 500 unless it is a retryable status", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(500, { message: "boom" }));
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getMe()).rejects.toThrow(/HTTP 500/);
    expect(calls).toHaveLength(1);
  });

  test("retries a transport failure and then recovers", async () => {
    let attempts = 0;
    const fetchImpl = (async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("socket hang up");
      return jsonResponse(200, { ok: true });
    }) as unknown as typeof globalThis.fetch;
    const client = makeClient(fetchImpl, { maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getMe()).resolves.toEqual({ ok: true });
    expect(attempts).toBe(2);
  });

  test("wraps a permanently failing transport as a status 0 error", async () => {
    const fetchImpl = (async () => {
      throw new Error("connection refused");
    }) as unknown as typeof globalThis.fetch;
    const client = makeClient(fetchImpl, { maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getMe().catch((err: unknown) => err);
    expect(error instanceof ConfigCatApiError).toBe(true);
    expect((error as ConfigCatApiError).status).toBe(0);
    expect((error as ConfigCatApiError).message).toContain("connection refused");
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request through AbortController and reports status 0", async () => {
    const { fetch } = mockTransport((call) => hangResponse(call.signal));
    const client = makeClient(fetch, { maxRetries: 0, timeoutMs: 20 });
    const error = await client.getMe().catch((err: unknown) => err);
    expect(error instanceof ConfigCatApiError).toBe(true);
    expect((error as ConfigCatApiError).status).toBe(0);
    expect((error as ConfigCatApiError).message).toMatch(/abort/i);
  });

  test("retries a timed-out attempt and succeeds on the next one", async () => {
    const { fetch, calls } = mockTransport((call, index) =>
      index === 0 ? hangResponse(call.signal) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1, timeoutMs: 20 });
    await expect(client.getMe()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("every timed-out attempt receives its own abort signal", async () => {
    const { fetch, calls } = mockTransport((call) => hangResponse(call.signal));
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1, timeoutMs: 10 });
    await client.getMe().catch(() => undefined);
    expect(calls).toHaveLength(3);
    const signals = new Set(calls.map((call) => call.signal));
    expect(signals.size).toBe(3);
    for (const call of calls) expect(call.signal?.aborted).toBe(true);
  });

  test("a fast response is not aborted by the timeout timer", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ok: true }));
    const client = makeClient(fetch, { timeoutMs: 200 });
    await expect(client.getMe()).resolves.toEqual({ ok: true });
    expect(calls[0]?.signal?.aborted).toBe(false);
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 is returned as raw text instead of throwing", async () => {
    const { fetch } = mockTransport(() => textResponse(200, '{"truncated": '));
    const client = makeClient(fetch);
    await expect(client.request<unknown>("GET", "/v1/me")).resolves.toBe('{"truncated": ');
  });

  test("malformed JSON error body is preserved verbatim on the error", async () => {
    const { fetch } = mockTransport(() => textResponse(502, "<html>bad gateway</html>"));
    const client = makeClient(fetch, { maxRetries: 0 });
    const error = await client.getMe().catch((err: unknown) => err);
    expect((error as ConfigCatApiError).body).toBe("<html>bad gateway</html>");
  });

  test("an empty 204 body resolves to undefined", async () => {
    const { fetch, calls } = mockTransport(() => emptyResponse(204));
    const client = makeClient(fetch);
    await expect(client.deleteTag(7)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined", async () => {
    const { fetch } = mockTransport(() => emptyResponse(200));
    const client = makeClient(fetch);
    await expect(client.request<unknown>("GET", "/v1/me")).resolves.toBeUndefined();
  });

  test("a JSON null body stays null", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, null));
    const client = makeClient(fetch);
    await expect(client.request<unknown>("GET", "/v1/me")).resolves.toBeNull();
  });
});
