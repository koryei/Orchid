import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "my-resource-group";
const WS = "my-workspace";
const SCOPE_PARAMS = { subscriptionId: SUB, resourceGroup: RG, workspace: WS };

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Fetch stub replaying a scripted list of responses (the last one repeats). */
function scripted(responses: readonly (() => Response)[]): { fetch: FetchLike; calls: () => number } {
  let call = 0;
  const fetchImpl: FetchLike = async () => {
    const factory = responses[Math.min(call, responses.length - 1)];
    call += 1;
    if (!factory) {
      throw new Error("scripted fetch has no responses");
    }
    return factory();
  };
  return { fetch: fetchImpl, calls: () => call };
}

/** Fetch stub that hangs until its signal aborts. */
const hangingFetch: FetchLike = (_input, init) =>
  new Promise((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        reject(signal.reason instanceof Error ? signal.reason : new Error("aborted"));
      },
      { once: true }
    );
  });

describe("chaos: rate limiting", () => {
  test("429 with numeric Retry-After waits before retrying", async () => {
    const script = scripted([() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.05" }), () => json({ value: [] })]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 2, baseDelayMs: 1, ...SCOPE_PARAMS });
    const started = Date.now();
    await expect(client.listAssets()).resolves.toEqual({ value: [] });
    expect(Date.now() - started).toBeGreaterThanOrEqual(35);
    expect(script.calls()).toBe(2);
  });

  test("429 with HTTP-date Retry-After is honoured and capped by maxDelayMs", async () => {
    const retryAt = new Date(Date.now() + 60_000).toUTCString();
    const script = scripted([() => json({ code: "TooManyRequests" }, 429, { "Retry-After": retryAt }), () => json({ value: [] })]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 2, baseDelayMs: 1, maxDelayMs: 40, ...SCOPE_PARAMS });
    const started = Date.now();
    await expect(client.listServices()).resolves.toEqual({ value: [] });
    expect(Date.now() - started).toBeGreaterThanOrEqual(30);
    expect(script.calls()).toBe(2);
  });

  test("429 with an unparseable Retry-After falls back to exponential backoff", async () => {
    const script = scripted([() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "soon-ish" }), () => json({ value: [] })]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 1, baseDelayMs: 20, ...SCOPE_PARAMS });
    const started = Date.now();
    await expect(client.listModels()).resolves.toEqual({ value: [] });
    expect(Date.now() - started).toBeGreaterThanOrEqual(15);
    expect(script.calls()).toBe(2);
  });

  test("exhausted 429 retries surface an ApiError carrying the body", async () => {
    const script = scripted([() => json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 1, baseDelayMs: 1, ...SCOPE_PARAMS });
    const error = await client.listAssets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "slow down" });
    }
    expect(script.calls()).toBe(2);
  });
});

describe("chaos: transient outages", () => {
  test("502 gateway blip is retried", async () => {
    const script = scripted([() => json({ code: "BadGateway" }, 502), () => json({ name: "asset-1" })]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 2, baseDelayMs: 1, ...SCOPE_PARAMS });
    await expect(client.getAsset("asset-1:1")).resolves.toEqual({ name: "asset-1" });
    expect(script.calls()).toBe(2);
  });

  test("503 service unavailable is retried twice before succeeding", async () => {
    const script = scripted([
      () => json({ code: "Unavailable" }, 503),
      () => json({ code: "Unavailable" }, 503),
      () => json({ computeType: "AKS", id: "svc-1" }),
    ]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 2, baseDelayMs: 1, ...SCOPE_PARAMS });
    await expect(client.getService("svc-1")).resolves.toEqual({ computeType: "AKS", id: "svc-1" });
    expect(script.calls()).toBe(3);
  });

  test("504 gateway timeout is retried", async () => {
    const script = scripted([() => json({ code: "GatewayTimeout" }, 504), () => json({ id: "op-1", state: "Succeeded" })]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 1, baseDelayMs: 1, ...SCOPE_PARAMS });
    await expect(client.getOperation("op-1")).resolves.toEqual({ id: "op-1", state: "Succeeded" });
    expect(script.calls()).toBe(2);
  });

  test("a 502/503/504 storm recovers on the final attempt", async () => {
    const script = scripted([
      () => json({ code: "BadGateway" }, 502),
      () => json({ code: "Unavailable" }, 503),
      () => json({ code: "GatewayTimeout" }, 504),
      () => json({ primaryKey: "p", secondaryKey: "s" }),
    ]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 3, baseDelayMs: 1, ...SCOPE_PARAMS });
    await expect(client.listServiceKeys("svc-1")).resolves.toEqual({ primaryKey: "p", secondaryKey: "s" });
    expect(script.calls()).toBe(4);
  });

  test("an exhausted outage throws the last ApiError status", async () => {
    const script = scripted([() => json({ code: "GatewayTimeout" }, 504)]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 2, baseDelayMs: 1, ...SCOPE_PARAMS });
    const error = await client.getModel("m:1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(script.calls()).toBe(3);
  });

  test("retries never exceed maxRetries", async () => {
    const script = scripted([() => json({ code: "Unavailable" }, 503)]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 3, baseDelayMs: 1, ...SCOPE_PARAMS });
    await expect(client.listProfiles("image-1")).rejects.toThrow("HTTP 503");
    expect(script.calls()).toBe(4);
  });

  test("network failures are retried and then succeed", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError("ECONNRESET");
      }
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1, ...SCOPE_PARAMS });
    await expect(client.listAssets()).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });

  test("exhausted network failures rethrow the transport error", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      throw new TypeError("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1, ...SCOPE_PARAMS });
    await expect(client.listAssets()).rejects.toThrow("socket hang up");
    expect(calls).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging request is aborted by the per-attempt timeout", async () => {
    const client = new OrchidClient({ fetch: hangingFetch, timeoutMs: 10, maxRetries: 0, ...SCOPE_PARAMS });
    await expect(client.getAsset("a:1")).rejects.toThrow("timed out after 10ms");
  });

  test("a timed out attempt is retried and can succeed", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = (input, init) => {
      calls += 1;
      if (calls === 1) {
        return hangingFetch(input, init);
      }
      return Promise.resolve(json({ value: [] }));
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 10, maxRetries: 1, baseDelayMs: 1, ...SCOPE_PARAMS });
    await expect(client.listAssets()).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });

  test("a caller abort cancels an in-flight request", async () => {
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: hangingFetch, timeoutMs: 5_000, maxRetries: 2, ...SCOPE_PARAMS });
    const pending = client.getAsset("a:1", {}, { signal: controller.signal }).catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 5);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.name).toBe("AbortError");
    }
  });

  test("a caller abort interrupts the retry backoff sleep", async () => {
    const script = scripted([() => json({ code: "Unavailable" }, 503)]);
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 3, baseDelayMs: 5_000, ...SCOPE_PARAMS });
    const pending = client.listAssets({}, { signal: controller.signal }).catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 5);
    const started = Date.now();
    const error = await pending;
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(error instanceof Error && error.name === "AbortError").toBe(true);
    expect(script.calls()).toBe(1);
  });

  test("a pre-aborted signal never dispatches a request", async () => {
    const script = scripted([() => json({ value: [] })]);
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: script.fetch, ...SCOPE_PARAMS });
    await expect(client.listAssets({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(script.calls()).toBe(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a success status raises ApiError", async () => {
    const script = scripted([() => new Response("{not-json", { status: 200 })]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 3, ...SCOPE_PARAMS });
    const error = await client.getService("svc-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
    expect(script.calls()).toBe(1);
  });

  test("malformed JSON on an error status is preserved as raw text", async () => {
    const script = scripted([() => new Response("<html>boom", { status: 500 })]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 2, ...SCOPE_PARAMS });
    const error = await client.getAsset("a:1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom");
    }
    expect(script.calls()).toBe(1);
  });

  test("204 no-content delete resolves undefined", async () => {
    const script = scripted([() => new Response(null, { status: 204 })]);
    const client = new OrchidClient({ fetch: script.fetch, ...SCOPE_PARAMS });
    await expect(client.deleteModel("m:1")).resolves.toBeUndefined();
    expect(script.calls()).toBe(1);
  });

  test("empty 200 body resolves undefined", async () => {
    const script = scripted([() => new Response("", { status: 200 })]);
    const client = new OrchidClient({ fetch: script.fetch, ...SCOPE_PARAMS });
    await expect(client.getAsset("a:1")).resolves.toBeUndefined();
  });

  test("201 created token payload is parsed", async () => {
    const script = scripted([() => json({ accessToken: "abc", tokenType: "Bearer" }, 201)]);
    const client = new OrchidClient({ fetch: script.fetch, ...SCOPE_PARAMS });
    await expect(client.getServiceToken("svc-1")).resolves.toEqual({ accessToken: "abc", tokenType: "Bearer" });
  });

  test("202 accepted without a body resolves undefined", async () => {
    const script = scripted([() => new Response(null, { status: 202 })]);
    const client = new OrchidClient({ fetch: script.fetch, ...SCOPE_PARAMS });
    await expect(client.createService({ name: "svc-1", computeType: "ACI" })).resolves.toBeUndefined();
    await expect(client.patchService("svc-1", [{ op: "replace", path: "/description", value: "x" }])).resolves.toBeUndefined();
    expect(script.calls()).toBe(2);
  });

  test("client errors are never retried", async () => {
    const script = scripted([() => json({ code: "BadRequest" }, 400)]);
    const client = new OrchidClient({ fetch: script.fetch, maxRetries: 3, ...SCOPE_PARAMS });
    await expect(client.registerModel({ name: "m", url: "u", mimeType: "text/plain" })).rejects.toThrow("HTTP 400");
    expect(script.calls()).toBe(1);
  });
});
