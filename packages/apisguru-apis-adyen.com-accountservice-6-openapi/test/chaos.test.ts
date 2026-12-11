import { describe, expect, test } from "bun:test";
import { AccountApiError, AccountServiceClient, SDK_ENDPOINTS, type JsonObject } from "../src/client";
import { BASE, captureError, hang, json, mockFetch } from "./helpers";

const hit = (client: AccountServiceClient): Promise<JsonObject> =>
  client.getAccountHolder({ accountHolderCode: "AH1" });

describe("429 rate limiting", () => {
  test("Retry-After seconds are honoured before the retry", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? json({ errorType: "rateLimit" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new AccountServiceClient({ fetch, maxRetries: 1 });
    const started = Date.now();
    const res = await hit(client);
    expect(res.ok).toBe(true);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("Retry-After delays the retry by roughly the requested time", async () => {
    const stamps: number[] = [];
    const { fetch } = mockFetch((_call, index) => {
      stamps.push(Date.now());
      return index === 0 ? json({}, 429, { "Retry-After": "0.12" }) : json({ ok: true });
    });
    const client = new AccountServiceClient({ fetch, maxRetries: 1 });
    await hit(client);
    expect(stamps).toHaveLength(2);
    const gap = (stamps[1] as number) - (stamps[0] as number);
    expect(gap).toBeGreaterThanOrEqual(100);
  });

  test("exhausted retries surface the 429 as AccountApiError", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorType: "rateLimit" }, 429, { "Retry-After": "0" }));
    const client = new AccountServiceClient({ fetch, maxRetries: 2 });
    const error = await captureError(() => hit(client));
    expect(error).toBeInstanceOf(AccountApiError);
    expect((error as AccountApiError).status).toBe(429);
    expect(calls).toHaveLength(3);
  });

  test("a non-numeric Retry-After falls back to linear backoff", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0 ? json({}, 429, { "Retry-After": "later" }) : json({ ok: true })
    );
    const client = new AccountServiceClient({ fetch, maxRetries: 1 });
    expect((await hit(client)).ok).toBe(true);
    expect(calls).toHaveLength(2);
  });
});

describe("transient outages", () => {
  test("retries 502, 503 and 504 in sequence before succeeding", async () => {
    const statuses = [502, 503, 504];
    const { fetch, calls } = mockFetch((_call, index) => {
      const status = statuses[index];
      return status === undefined ? json({ ok: true }) : new Response("outage", { status });
    });
    const client = new AccountServiceClient({ fetch, maxRetries: 3 });
    const res = await hit(client);
    expect(res.ok).toBe(true);
    expect(calls).toHaveLength(4);
  });

  test("a 500 is not retried", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "boom" }, 500));
    const client = new AccountServiceClient({ fetch, maxRetries: 3 });
    const error = await captureError(() => hit(client));
    expect((error as AccountApiError).status).toBe(500);
    expect(calls).toHaveLength(1);
  });

  test("retries a network-level rejection then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) {
        throw new Error("socket hang up");
      }
      return json({ ok: true });
    });
    const client = new AccountServiceClient({ fetch, maxRetries: 1 });
    expect((await hit(client)).ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("rethrows the network error once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => {
      throw new Error("connection reset");
    });
    const client = new AccountServiceClient({ fetch, maxRetries: 1 });
    const error = await captureError(() => hit(client));
    expect(error.message).toBe("connection reset");
    expect(calls).toHaveLength(2);
  });
});

describe("timeouts and aborts", () => {
  test("AbortController timeout aborts a hanging request", async () => {
    const { fetch } = mockFetch((call) => hang(call));
    const client = new AccountServiceClient({ fetch, timeoutMs: 10, maxRetries: 0 });
    const started = Date.now();
    await captureError(() => hit(client));
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("an already aborted caller signal rejects without a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = new AccountServiceClient({ fetch, signal: controller.signal });
    await captureError(() => hit(client));
    expect(calls).toHaveLength(0);
  });

  test("aborting mid-flight rejects the pending request", async () => {
    const { fetch, calls } = mockFetch((call) => hang(call));
    const controller = new AbortController();
    const client = new AccountServiceClient({ fetch, timeoutMs: 5000, maxRetries: 0 });
    const pending = client.getAccountHolder(
      { accountHolderCode: "AH1" },
      { signal: controller.signal }
    );
    setTimeout(() => controller.abort(), 5);
    const error = await captureError(() => pending);
    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(1);
  });
});

describe("response bodies", () => {
  test("malformed JSON raises AccountApiError carrying the raw text", async () => {
    const { fetch } = mockFetch(() => new Response('{"broken": ', { status: 200 }));
    const client = new AccountServiceClient({ fetch });
    const error = await captureError(() => hit(client));
    expect(error).toBeInstanceOf(AccountApiError);
    expect((error as AccountApiError).status).toBe(200);
    expect((error as AccountApiError).body).toBe('{"broken": ');
  });

  test("empty 204 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new AccountServiceClient({ fetch });
    expect(await hit(client)).toBeUndefined();
  });

  test("an empty 200 body resolves to undefined instead of throwing", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new AccountServiceClient({ fetch });
    expect(await hit(client)).toBeUndefined();
  });

  test("error bodies are parsed and attached to AccountApiError", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "702", status: 422 }, 422));
    const client = new AccountServiceClient({ fetch });
    const error = await captureError(() => hit(client));
    const apiError = error as AccountApiError;
    expect(apiError.status).toBe(422);
    expect((apiError.body as { errorCode?: string }).errorCode).toBe("702");
  });
});

describe("request shaping", () => {
  test("every SDK endpoint is reachable through the generic invoke path", async () => {
    const { fetch, calls } = mockFetch(() => json({ resultCode: "Success" }));
    const client = new AccountServiceClient({ fetch });
    for (const endpoint of SDK_ENDPOINTS) {
      await client.invoke(endpoint.path, { probe: endpoint.operationId });
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `/cal/services/Account/v6${endpoint.path}`)
    );
    for (const call of calls) {
      expect(call.method).toBe("POST");
      expect(call.headers.get("Content-Type")).toBe("application/json");
      expect(JSON.parse(call.body ?? "{}").probe).toBeDefined();
    }
  });

  test("per-call headers override client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AccountServiceClient({ fetch, headers: { "X-Api-Key": "default" } });
    await client.getTaxForm(
      { accountHolderCode: "AH1", formType: "1099-K", year: 2020 },
      { headers: { "X-Api-Key": "override", "Idempotency-Key": "idem-1" } }
    );
    const call = calls[0];
    expect(call?.headers.get("X-Api-Key")).toBe("override");
    expect(call?.headers.get("Idempotency-Key")).toBe("idem-1");
  });

  test("buildUrl refuses foreign origins and normalises trailing slashes", () => {
    const client = new AccountServiceClient({ baseUrl: "https://example.test/v6///" });
    expect(client.buildUrl("createAccount")).toBe("https://example.test/v6/createAccount");
    expect(() => client.buildUrl("//evil.test/x")).toThrow(/foreign origin/);
  });

  test("the base URL defaults to the Adyen test endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AccountServiceClient({ fetch });
    await client.closeAccount({ accountCode: "AC1" });
    expect(calls[0]?.url).toBe(`${BASE}/closeAccount`);
  });
});
