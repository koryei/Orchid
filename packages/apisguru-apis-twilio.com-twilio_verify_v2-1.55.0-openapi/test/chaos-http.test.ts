import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { startChaosMock, type ChaosMock } from "./chaos-server";

const SERVICE_SID = `VA${"a".repeat(32)}`;
const SAFELIST_NUMBER = "+15551234567";

let mock: ChaosMock;

beforeEach(() => {
  mock = startChaosMock();
});

afterAll(() => {
  mock.stop();
});

function client(options: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: mock.url,
    accountSid: "AC123",
    authToken: "secret",
    baseDelayMs: options.baseDelayMs ?? 1,
    maxRetries: options.maxRetries ?? 2,
    timeoutMs: options.timeoutMs ?? 1_000,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After over the exponential base delay", async () => {
    mock.script([
      { status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0.05" } },
      { status: 200, body: { services: [] } },
    ]);
    const started = Date.now();
    const result = await client({ baseDelayMs: 1_000 }).listService();
    const elapsed = Date.now() - started;
    expect(result).toEqual({ services: [] });
    expect(mock.count()).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
    expect(elapsed).toBeLessThan(900);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    mock.script([
      { status: 429, body: { message: "slow down" } },
      { status: 200, body: { ok: true } },
    ]);
    const started = Date.now();
    await client({ baseDelayMs: 40 }).listService();
    expect(Date.now() - started).toBeGreaterThanOrEqual(35);
    expect(mock.count()).toBe(2);
  });

  test("uses each attempt's own Retry-After value", async () => {
    mock.script([
      { status: 429, headers: { "Retry-After": "0.03" } },
      { status: 429, headers: { "Retry-After": "0.03" } },
      { status: 200, body: { ok: true } },
    ]);
    const started = Date.now();
    await client({ maxRetries: 2, baseDelayMs: 1 }).listService();
    expect(Date.now() - started).toBeGreaterThanOrEqual(55);
    expect(mock.count()).toBe(3);
  });

  test("surfaces ApiError 429 once retries are exhausted", async () => {
    mock.script([{ status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } }]);
    const error = await client({ maxRetries: 1 }).listService().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(mock.count()).toBe(2);
  });
});

describe("chaos: transient upstream outages", () => {
  test("retries 502 and then succeeds", async () => {
    mock.script([
      { status: 502, body: { message: "bad gateway" } },
      { status: 200, body: { sid: SERVICE_SID } },
    ]);
    const result = await client().fetchService({ Sid: SERVICE_SID });
    expect(result).toEqual({ sid: SERVICE_SID });
    expect(mock.count()).toBe(2);
  });

  test("retries 503 and then succeeds", async () => {
    mock.script([
      { status: 503, body: { message: "unavailable" } },
      { status: 200, body: { sid: SERVICE_SID } },
    ]);
    await expect(client().fetchService({ Sid: SERVICE_SID })).resolves.toEqual({ sid: SERVICE_SID });
    expect(mock.count()).toBe(2);
  });

  test("retries 504 and then succeeds", async () => {
    mock.script([
      { status: 504, body: { message: "gateway timeout" } },
      { status: 200, body: { sid: SERVICE_SID } },
    ]);
    await expect(client().fetchService({ Sid: SERVICE_SID })).resolves.toEqual({ sid: SERVICE_SID });
    expect(mock.count()).toBe(2);
  });

  test("rides out a stateful 502 -> 503 -> 429 -> 200 outage", async () => {
    mock.script([
      { status: 502 },
      { status: 503 },
      { status: 429, headers: { "Retry-After": "0" } },
      { status: 200, body: { recovered: true } },
    ]);
    const result = await client({ maxRetries: 3 }).listService();
    expect(result).toEqual({ recovered: true });
    expect(mock.count()).toBe(4);
    expect(mock.trail()).toEqual([
      "GET /v2/Services",
      "GET /v2/Services",
      "GET /v2/Services",
      "GET /v2/Services",
    ]);
  });

  test("does not retry a 500", async () => {
    mock.script([{ status: 500, body: { message: "boom" } }]);
    const error = await client({ maxRetries: 3 }).listService().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(mock.count()).toBe(1);
  });

  test("does not retry a 404", async () => {
    mock.script([{ status: 404, body: { message: "not found" } }]);
    await expect(client({ maxRetries: 3 }).fetchService({ Sid: SERVICE_SID })).rejects.toThrow("HTTP 404");
    expect(mock.count()).toBe(1);
  });

  test("resends the identical form body on every POST retry", async () => {
    mock.script([
      { status: 503 },
      { status: 200, body: { sid: SERVICE_SID } },
    ]);
    await client().createService({ FriendlyName: "Chaos Service", CodeLength: 6 });
    const bodies = mock.requests.map((entry) => entry.body);
    expect(bodies.length).toBe(2);
    expect(bodies[0]).toBe(bodies[1]);
    expect(new URLSearchParams(bodies[0] ?? "").get("FriendlyName")).toBe("Chaos Service");
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging response with AbortController", async () => {
    mock.script([{ status: 200, hang: true }]);
    const started = Date.now();
    const error = await client({ timeoutMs: 25, maxRetries: 0 }).listService().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(mock.count()).toBe(1);
  });

  test("retries after a timeout when retries remain", async () => {
    mock.script([{ status: 200, hang: true }, { status: 200, body: { late: true } }]);
    const result = await client({ timeoutMs: 25, maxRetries: 1, baseDelayMs: 1 }).listService();
    expect(result).toEqual({ late: true });
    expect(mock.count()).toBe(2);
  });

  test("a slow but in-budget response is not aborted", async () => {
    mock.script([{ status: 200, body: { slow: true }, delayMs: 30 }]);
    await expect(client({ timeoutMs: 500, maxRetries: 0 }).listService()).resolves.toEqual({ slow: true });
  });

  test("a caller signal aborts an in-flight request", async () => {
    mock.script([{ status: 200, hang: true }]);
    const controller = new AbortController();
    const pending = client({ timeoutMs: 5_000, maxRetries: 0 }).listService({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(mock.count()).toBe(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200", async () => {
    mock.script([{ status: 200, body: "{not-json" }]);
    await expect(client({ maxRetries: 0 }).listService()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text body of a malformed error response", async () => {
    mock.script([{ status: 400, body: "<html>bad request</html>" }]);
    const error = await client({ maxRetries: 0 }).listService().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request</html>");
    }
  });

  test("resolves an empty 204 to undefined", async () => {
    mock.script([{ status: 204 }]);
    await expect(client().deleteSafelist({ PhoneNumber: SAFELIST_NUMBER })).resolves.toBeUndefined();
    expect(mock.requests[0]?.method).toBe("DELETE");
  });

  test("resolves an empty 200 body to undefined", async () => {
    mock.script([{ status: 200 }]);
    await expect(client().listService()).resolves.toBeUndefined();
  });

  test("treats a truncated JSON body as malformed", async () => {
    mock.script([{ status: 200, body: '{"services":[' }]);
    await expect(client({ maxRetries: 0 }).listService()).rejects.toThrow("Malformed JSON response");
  });
});

describe("chaos: network faults", () => {
  test("retries a transport failure and then succeeds", async () => {
    let calls = 0;
    const flaky: FetchLike = async (input, init) => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError("connection reset");
      }
      return fetch(input, init);
    };
    mock.script([{ status: 200, body: { ok: true } }]);
    const result = await new OrchidClient({ fetch: flaky, baseUrl: mock.url, baseDelayMs: 1, maxRetries: 1 }).listService();
    expect(result).toEqual({ ok: true });
    expect(calls).toBe(2);
    expect(mock.count()).toBe(1);
  });

  test("redacts credentials from an exhausted transport failure", async () => {
    const broken: FetchLike = () => {
      throw new TypeError("socket closed for secret-token");
    };
    const error = await new OrchidClient({
      fetch: broken,
      accountSid: "AC123",
      authToken: "secret-token",
      maxRetries: 0,
    })
      .listService()
      .catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).not.toContain("secret-token");
    expect(message).toContain("[redacted]");
  });
});

describe("chaos: concurrency against the stateful mock", () => {
  test("eight concurrent requests each get their own response", async () => {
    mock.script([
      { status: 200, body: { n: 1 } },
      { status: 200, body: { n: 2 } },
      { status: 200, body: { n: 3 } },
      { status: 200, body: { n: 4 } },
      { status: 200, body: { n: 5 } },
      { status: 200, body: { n: 6 } },
      { status: 200, body: { n: 7 } },
      { status: 200, body: { n: 8 } },
    ]);
    const results = await Promise.all(
      Array.from({ length: 8 }, () => client().listService())
    );
    const seen = results.map((entry) => entry?.n).sort((a, b) => Number(a) - Number(b));
    expect(seen).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(mock.count()).toBe(8);
  });

  test("basic auth header is identical on every concurrent request", async () => {
    mock.script([{ status: 200, body: { ok: true } }]);
    await Promise.all([client().listService(), client().listService(), client().listService()]);
    const headers = mock.requests.map((entry) => entry.headers.get("Authorization"));
    expect(new Set(headers).size).toBe(1);
    expect(headers[0]).toBe(`Basic ${btoa("AC123:secret")}`);
  });
});
