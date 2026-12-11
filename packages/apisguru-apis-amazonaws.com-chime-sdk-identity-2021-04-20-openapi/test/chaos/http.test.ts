import { describe, expect, test } from "bun:test";
import { ApiError, ChimeIdentityClient, createClient } from "../../src/client";
import { chaosFetch, flakyNetwork } from "./support";

const arn = "arn:aws:chime:us-east-1:123456789012:app-instance/abc";

function client(fetchImpl: ReturnType<typeof chaosFetch>["fetch"], extra = {}): ChimeIdentityClient {
  return createClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2, ...extra });
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After backs off and then succeeds", async () => {
    const mock = chaosFetch([
      { status: 429, body: { message: "throttled" }, headers: { "Retry-After": "0" } },
      { status: 200, body: { AppInstances: [] } },
    ]);
    const result = await client(mock.fetch).listAppInstances();
    expect(result).toEqual({ AppInstances: [] });
    expect(mock.calls).toHaveLength(2);
  });

  test("429 honours a numeric Retry-After delay before replaying", async () => {
    const mock = chaosFetch([
      { status: 429, headers: { "Retry-After": "0.02" } },
      { status: 200, body: { AppInstances: [] } },
    ]);
    const started = Date.now();
    await client(mock.fetch).listAppInstances();
    expect(mock.calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(10);
  });

  test("429 exhaustion surfaces ApiError with the throttle body", async () => {
    const mock = chaosFetch([{ status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } }]);
    const error = await client(mock.fetch, { maxRetries: 2 })
      .listAppInstances()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(mock.calls).toHaveLength(3);
  });

  for (const status of [502, 503, 504]) {
    test(`${status} transient outage is retried and then recovers`, async () => {
      const mock = chaosFetch([
        { status, body: { message: "unavailable" } },
        { status: 200, body: { AppInstance: { AppInstanceArn: arn } } },
      ]);
      const result = await client(mock.fetch).describeAppInstance({ appInstanceArn: arn });
      expect(result.AppInstance?.AppInstanceArn).toBe(arn);
      expect(mock.calls).toHaveLength(2);
    });
  }

  test("500 is retried but a 400 is not", async () => {
    const server = chaosFetch([{ status: 500 }, { status: 200, body: { AppInstances: [] } }]);
    await client(server.fetch).listAppInstances();
    expect(server.calls).toHaveLength(2);

    const bad = chaosFetch([{ status: 400, body: { message: "bad request" } }]);
    const error = await client(bad.fetch).listAppInstances().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(bad.calls).toHaveLength(1);
  });

  test("network reset is retried before succeeding", async () => {
    const result = (await client(flakyNetwork(2)).listAppInstances()) as unknown as { ok?: boolean };
    expect(result.ok).toBe(true);
  });

  test("network reset exhaustion rejects with the transport error", async () => {
    const clientUnderTest = client(flakyNetwork(5, new Error("ECONNRESET")), { maxRetries: 1 });
    await expect(clientUnderTest.listAppInstances()).rejects.toThrow("ECONNRESET");
  });

  test("each request starts with a fresh retry budget", async () => {
    const mock = chaosFetch([
      { status: 503 },
      { status: 200, body: { AppInstances: [] } },
      { status: 503 },
      { status: 200, body: { AppInstances: [] } },
    ]);
    const clientUnderTest = client(mock.fetch, { maxRetries: 1 });
    await clientUnderTest.listAppInstances();
    await clientUnderTest.listAppInstances();
    expect(mock.calls).toHaveLength(4);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("per-attempt timeout aborts a hanging response", async () => {
    const mock = chaosFetch([{ status: 200, body: {}, delayMs: 400 }]);
    const clientUnderTest = client(mock.fetch, { timeoutMs: 15, maxRetries: 0 });
    await expect(clientUnderTest.listAppInstances()).rejects.toThrow("aborted");
    expect(mock.calls).toHaveLength(1);
  });

  test("timeout retries the hanging attempt when a budget remains", async () => {
    const mock = chaosFetch([{ status: 200, body: {}, delayMs: 400 }]);
    const clientUnderTest = client(mock.fetch, { timeoutMs: 15, maxRetries: 1 });
    await expect(clientUnderTest.listAppInstances()).rejects.toThrow("aborted");
    expect(mock.calls).toHaveLength(2);
  });

  test("caller abort cancels an in-flight request", async () => {
    const controller = new AbortController();
    const mock = chaosFetch([{ status: 200, body: {}, delayMs: 400 }]);
    const clientUnderTest = client(mock.fetch, { maxRetries: 0, timeoutMs: 5_000 });
    const pending = clientUnderTest.listAppInstances({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toThrow("aborted");
  });

  test("an already-aborted signal fails fast", async () => {
    const controller = new AbortController();
    controller.abort();
    const mock = chaosFetch([{ status: 200, body: {}, delayMs: 400 }]);
    const clientUnderTest = client(mock.fetch, { maxRetries: 0, timeoutMs: 5_000 });
    await expect(clientUnderTest.listAppInstances({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON is returned verbatim instead of throwing", async () => {
    const mock = chaosFetch([{ status: 200, body: '{"AppInstances": [' }]);
    const result = await client(mock.fetch).listAppInstances();
    expect(result as unknown).toBe('{"AppInstances": [');
  });

  test("empty 204 response resolves to undefined", async () => {
    const mock = chaosFetch([{ status: 204, empty: true }]);
    await expect(client(mock.fetch).deleteAppInstance({ appInstanceArn: arn })).resolves.toBeUndefined();
  });

  test("empty 200 body resolves to undefined", async () => {
    const mock = chaosFetch([{ status: 200, empty: true }]);
    await expect(client(mock.fetch).listTagsForResource({ arn })).resolves.toBeUndefined();
  });

  test("204 from tagResource is accepted", async () => {
    const mock = chaosFetch([{ status: 204, empty: true }]);
    await expect(
      client(mock.fetch).tagResource({ ResourceARN: arn, Tags: [{ Key: "k", Value: "v" }] })
    ).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("prototype pollution in a response body does not leak into Object.prototype", async () => {
    const mock = chaosFetch([{ status: 200, body: '{"__proto__":{"polluted":true}}' }]);
    await client(mock.fetch).listAppInstances();
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("path traversal segments stay inside the encoded path parameter", async () => {
    const mock = chaosFetch([{ status: 200, body: {} }]);
    await client(mock.fetch).describeAppInstance({ appInstanceArn: "../../admin" });
    const pathname = mock.calls[0]?.url.pathname ?? "";
    expect(pathname.startsWith("/app-instances/")).toBe(true);
    expect(pathname.split("/").includes("admin")).toBe(false);
  });
});
