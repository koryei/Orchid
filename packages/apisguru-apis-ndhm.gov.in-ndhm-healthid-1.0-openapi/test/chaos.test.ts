import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, HealthIdClient, retryAfterMs } from "../src/client";
import { closedPortUrl, json, sequence, startMock, timed, type MockHandle } from "./mock-server";

let handle: MockHandle | null = null;

function serve(reply: Parameters<typeof startMock>[0]): HealthIdClient {
  handle = startMock(reply);
  return new HealthIdClient({ baseUrl: handle.baseUrl, maxRetries: 2, baseDelayMs: 5, maxDelayMs: 60 });
}

afterEach(() => {
  handle?.stop();
  handle = null;
});

describe("rate limiting and transient outages", () => {
  test("429 with Retry-After backs off before the retry succeeds", async () => {
    const client = serve(
      sequence(() => json({ message: "slow down" }, 429, { "Retry-After": "0.05" }), () => json("cert"))
    );
    await expect(client.getCert()).resolves.toBe("cert");
    expect(handle?.calls).toHaveLength(2);
  });

  test("502 is retried and then succeeds", async () => {
    const client = serve(
      sequence(() => json({ message: "bad gateway" }, 502), () => json([{ code: "1", name: "Jharkhand" }]))
    );
    const states = await client.getStates();
    expect(states).toHaveLength(1);
    expect(handle?.calls).toHaveLength(2);
  });

  test("503 then 504 then success uses the whole retry budget", async () => {
    const client = serve(sequence(() => json({}, 503), () => json({}, 504), () => json({ txnId: "txn-3" })));
    await expect(client.accountAadhaarGenerateOtp({ aadhaar: "1234" })).resolves.toEqual({ txnId: "txn-3" });
    expect(handle?.calls).toHaveLength(3);
  });

  test("exhausted retries surface ApiError with status and parsed body", async () => {
    const client = serve(() => json({ message: "down" }, 503));
    const error = await client.getCert().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(handle?.calls).toHaveLength(3);
  });

  test("Retry-After is capped by maxDelayMs", async () => {
    const client = serve(sequence(() => json({}, 429, { "Retry-After": "120" }), () => json("ok")));
    const elapsed = await timed(() => client.getCert());
    expect(elapsed).toBeLessThan(2_000);
    expect(handle?.calls).toHaveLength(2);
  });

  test("Retry-After accepts an HTTP-date", () => {
    const future = new Date(Date.now() + 3_000).toUTCString();
    const delta = retryAfterMs(future);
    expect(delta).toBeGreaterThan(1_000);
    expect(delta).toBeLessThanOrEqual(3_000);
    expect(retryAfterMs("2")).toBe(2_000);
    expect(retryAfterMs("not-a-date")).toBe(0);
    expect(retryAfterMs(null)).toBe(0);
  });
});

describe("timeouts and aborts", () => {
  test("a hanging server is aborted by timeoutMs", async () => {
    handle = startMock(() => "hang");
    const client = new HealthIdClient({ baseUrl: handle.baseUrl, timeoutMs: 25, maxRetries: 0 });
    await expect(client.getCert()).rejects.toThrow();
  });

  test("a hanging server is retried before giving up", async () => {
    handle = startMock(() => "hang");
    const client = new HealthIdClient({ baseUrl: handle.baseUrl, timeoutMs: 20, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getCert()).rejects.toThrow();
    expect(handle.calls).toHaveLength(2);
  });

  test("caller signal aborts an in-flight request", async () => {
    handle = startMock(() => "hang");
    const client = new HealthIdClient({ baseUrl: handle.baseUrl, timeoutMs: 5_000, maxRetries: 2 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    await expect(client.getAccount({ signal: controller.signal })).rejects.toThrow();
  });

  test("an already aborted signal short-circuits without a retry loop", async () => {
    handle = startMock(() => "hang");
    const client = new HealthIdClient({ baseUrl: handle.baseUrl, timeoutMs: 5_000, maxRetries: 3 });
    const controller = new AbortController();
    controller.abort();
    const started = performance.now();
    await expect(client.getCert({ signal: controller.signal })).rejects.toThrow();
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("network failure on a closed port is retried then rejected", async () => {
    const client = new HealthIdClient({ baseUrl: closedPortUrl(), maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getStates()).rejects.toThrow();
  });
});

describe("malformed and empty payloads", () => {
  test("malformed JSON is returned as raw text instead of throwing", async () => {
    const client = serve(() => new Response("{oops", { status: 200 }));
    await expect(client.getCert()).resolves.toBe("{oops");
  });

  test("malformed JSON on an error status keeps the raw body", async () => {
    const client = serve(() => new Response("<html>boom", { status: 500 }));
    const error = await client.getCert().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom");
    }
  });

  test("empty 204 resolves to undefined", async () => {
    const client = serve(() => new Response(null, { status: 204 }));
    await expect(client.deleteAccount()).resolves.toBeUndefined();
  });

  test("204 on a body endpoint also resolves to undefined", async () => {
    const client = serve(() => new Response(null, { status: 204 }));
    await expect(client.initiateAuth({ authMethod: "PASSWORD" })).resolves.toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const client = serve(() => new Response("", { status: 200 }));
    await expect(client.getAccount()).resolves.toBeUndefined();
  });
});

describe("stateful mock behaviour", () => {
  test("the mock answers differently per request and records every call", async () => {
    const client = serve(sequence(() => json({}, 503), () => json({}, 503), () => json({ name: "Asha" })));
    await expect(client.getAccount()).resolves.toEqual({ name: "Asha" });
    expect(handle?.calls.map((call) => call.method)).toEqual(["GET", "GET", "GET"]);
    expect(handle?.calls[0]?.url.pathname).toBe("/v1/account/profile");
  });

  test("body and query parameters survive the retry cycle", async () => {
    const client = serve(sequence(() => json({}, 503), () => json({ txnId: "t-1" })));
    const txn = await client.initiateAuth({ authMethod: "MOBILE_OTP", healthid: "demo@ndhm" }, { token: "t" });
    expect(txn.txnId).toBe("t-1");
    const second = handle?.calls[1];
    expect(JSON.parse(second?.body ?? "{}")).toEqual({ authMethod: "MOBILE_OTP", healthid: "demo@ndhm" });
    expect(second?.headers.get("X-Token")).toBe("t");
    expect(second?.headers.get("Content-Type")).toBe("application/json");
  });

  test("stateCode query parameter is kept across retries", async () => {
    const client = serve(sequence(() => json({}, 502), () => json([{ code: "01", name: "Bokaro" }])));
    const districts = await client.getDistricts("20");
    expect(districts[0]?.name).toBe("Bokaro");
    expect(handle?.calls[1]?.url.searchParams.get("stateCode")).toBe("20");
  });
});
