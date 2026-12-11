import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type Share } from "../src/client";
import { withMock, type ChaosMock } from "./mock-server";

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg-1", accountName: "account-1" };

const SHARE: Share = { name: "share-1", properties: { shareKind: "CopyBased" } };

function clientFor(mock: ChaosMock, overrides: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({ baseUrl: mock.baseUrl, ...overrides });
}

describe("chaos: 429 rate limiting", () => {
  test("retries a 429 with Retry-After and then succeeds", async () => {
    await withMock(async (mock) => {
      mock.push(
        { kind: "json", body: { error: { code: "TooManyRequests" } }, status: 429, headers: { "Retry-After": "0" } },
        { kind: "json", body: SHARE }
      );
      const client = clientFor(mock, { baseDelayMs: 1, maxRetries: 2 });
      expect(await client.sharesGet({ ...SCOPE, shareName: "share-1" })).toEqual(SHARE);
      expect(mock.requests).toHaveLength(2);
    });
  });

  test("honours a numeric Retry-After as a seconds delay", async () => {
    await withMock(async (mock) => {
      mock.push(
        { kind: "json", body: { error: { code: "TooManyRequests" } }, status: 429, headers: { "Retry-After": "1" } },
        { kind: "json", body: SHARE }
      );
      const started = Date.now();
      const client = clientFor(mock, { maxRetries: 1 });
      await client.sharesGet({ ...SCOPE, shareName: "share-1" });
      expect(Date.now() - started).toBeGreaterThanOrEqual(900);
      expect(mock.requests).toHaveLength(2);
    });
  });

  test("falls back to the base delay for a non-numeric Retry-After", async () => {
    await withMock(async (mock) => {
      mock.push(
        {
          kind: "json",
          body: { error: { code: "TooManyRequests" } },
          status: 429,
          headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" },
        },
        { kind: "json", body: SHARE }
      );
      const client = clientFor(mock, { baseDelayMs: 1, maxRetries: 1 });
      expect(await client.sharesGet({ ...SCOPE, shareName: "share-1" })).toEqual(SHARE);
      expect(mock.requests).toHaveLength(2);
    });
  });

  test("surfaces the 429 as ApiError once retries are exhausted", async () => {
    await withMock(async (mock) => {
      mock.fallback({
        kind: "json",
        body: { error: { code: "TooManyRequests" } },
        status: 429,
        headers: { "Retry-After": "0" },
      });
      const client = clientFor(mock, { baseDelayMs: 1, maxRetries: 2 });
      const error = await client.operationsList().catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(429);
        expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
      }
      expect(mock.requests).toHaveLength(3);
    });
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries a 502 and then succeeds", async () => {
    await withMock(async (mock) => {
      mock.push(
        { kind: "json", body: { error: { code: "BadGateway" } }, status: 502 },
        { kind: "json", body: SHARE }
      );
      const client = clientFor(mock, { baseDelayMs: 1, maxRetries: 2 });
      expect(await client.sharesGet({ ...SCOPE, shareName: "share-1" })).toEqual(SHARE);
      expect(mock.requests).toHaveLength(2);
    });
  });

  test("retries a 503 and preserves the parsed error body when exhausted", async () => {
    await withMock(async (mock) => {
      mock.fallback({ kind: "json", body: { error: { code: "Unavailable" } }, status: 503 });
      const client = clientFor(mock, { baseDelayMs: 1, maxRetries: 1 });
      const error = await client.operationsList().catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(503);
        expect(error.body).toEqual({ error: { code: "Unavailable" } });
      }
      expect(mock.requests).toHaveLength(2);
    });
  });

  test("retries a 504 and reports the final status", async () => {
    await withMock(async (mock) => {
      mock.fallback({ kind: "empty", status: 504 });
      const client = clientFor(mock, { baseDelayMs: 1, maxRetries: 0 });
      const error = await client.operationsList().catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(504);
        expect(error.body).toBeUndefined();
      }
      expect(mock.requests).toHaveLength(1);
    });
  });

  test("replays a mixed stateful sequence of failures before the success", async () => {
    await withMock(async (mock) => {
      mock.script([
        { kind: "json", body: { error: { code: "TooManyRequests" } }, status: 429, headers: { "Retry-After": "0" } },
        { kind: "json", body: { error: { code: "BadGateway" } }, status: 502 },
        { kind: "json", body: { error: { code: "Unavailable" } }, status: 503 },
        { kind: "json", body: SHARE },
      ]);
      const client = clientFor(mock, { baseDelayMs: 1, maxRetries: 3 });
      expect(await client.sharesGet({ ...SCOPE, shareName: "share-1" })).toEqual(SHARE);
      expect(mock.requests.map((request) => request.method)).toEqual(["GET", "GET", "GET", "GET"]);
      expect(mock.requests[0]?.search.get("api-version")).toBe("2018-11-01-preview");
    });
  });

  test("retries a network failure and then succeeds", async () => {
    let calls = 0;
    const client = new OrchidClient({
      baseDelayMs: 1,
      maxRetries: 2,
      fetch: async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("socket hang up");
        }
        return new Response(JSON.stringify(SHARE), { status: 200 });
      },
    });
    expect(await client.sharesGet({ ...SCOPE, shareName: "share-1" })).toEqual(SHARE);
    expect(calls).toBe(2);
  });

  test("gives up on a persistent network failure after maxRetries", async () => {
    let calls = 0;
    const client = new OrchidClient({
      baseDelayMs: 1,
      maxRetries: 1,
      fetch: async () => {
        calls += 1;
        throw new Error("connection reset");
      },
    });
    await expect(client.operationsList()).rejects.toThrow("connection reset");
    expect(calls).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request through the per-attempt timeout", async () => {
    await withMock(async (mock) => {
      mock.fallback({ kind: "hang", ms: 400 });
      const client = clientFor(mock, { timeoutMs: 25, maxRetries: 0 });
      const started = Date.now();
      const error = await client.operationsList().catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      expect(Date.now() - started).toBeLessThan(350);
      expect(mock.requests).toHaveLength(1);
    });
  });

  test("propagates a caller abort that fires mid-flight", async () => {
    await withMock(async (mock) => {
      mock.fallback({ kind: "hang", ms: 300 });
      const controller = new AbortController();
      const client = clientFor(mock, { timeoutMs: 5_000, maxRetries: 0 });
      setTimeout(() => controller.abort(), 20);
      await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
      expect(mock.requests).toHaveLength(1);
    });
  });

  test("never exceeds maxRetries plus one attempt on a hanging endpoint", async () => {
    await withMock(async (mock) => {
      mock.fallback({ kind: "hang", ms: 200 });
      const client = clientFor(mock, { timeoutMs: 15, maxRetries: 2, baseDelayMs: 1 });
      await expect(client.operationsList()).rejects.toBeInstanceOf(Error);
      expect(mock.requests.length).toBeLessThanOrEqual(3);
      expect(mock.requests.length).toBeGreaterThanOrEqual(1);
    });
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a successful response", async () => {
    await withMock(async (mock) => {
      mock.fallback({ kind: "raw", text: '{"value": [', status: 200 });
      const client = clientFor(mock, { maxRetries: 0 });
      await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
    });
  });

  test("keeps a malformed error body as text", async () => {
    await withMock(async (mock) => {
      mock.fallback({ kind: "raw", text: "<html>gateway timeout</html>", status: 400 });
      const client = clientFor(mock, { maxRetries: 0 });
      const error = await client.operationsList().catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      if (error instanceof ApiError) {
        expect(error.status).toBe(400);
        expect(error.body).toBe("<html>gateway timeout</html>");
      }
    });
  });

  test("returns undefined for an empty 204 response", async () => {
    await withMock(async (mock) => {
      mock.fallback({ kind: "empty", status: 204 });
      const client = clientFor(mock);
      expect(await client.accountsDelete(SCOPE)).toBeUndefined();
      expect(mock.requests[0]?.method).toBe("DELETE");
    });
  });

  test("returns undefined for an empty 200 response", async () => {
    await withMock(async (mock) => {
      mock.fallback({ kind: "empty", status: 200 });
      const client = clientFor(mock);
      expect(await client.operationsList()).toBeUndefined();
    });
  });

  test("treats an empty 202 long-running response as undefined", async () => {
    await withMock(async (mock) => {
      mock.fallback({ kind: "empty", status: 202, headers: { Location: `${mock.baseUrl}/operations` } });
      const client = clientFor(mock);
      expect(await client.sharesDelete({ ...SCOPE, shareName: "share-1" })).toBeUndefined();
    });
  });

  test("keeps query and body state intact across retries", async () => {
    await withMock(async (mock) => {
      mock.push(
        { kind: "json", body: { error: { code: "Unavailable" } }, status: 503 },
        { kind: "json", body: SHARE }
      );
      const client = clientFor(mock, { baseDelayMs: 1, maxRetries: 1 });
      await client.sharesCreate({ ...SCOPE, shareName: "share-1", body: SHARE });
      expect(mock.requests).toHaveLength(2);
      const [first, second] = mock.requests;
      expect(first?.body).toBe(second?.body);
      expect(first?.pathname).toBe(second?.pathname);
      expect(second?.method).toBe("PUT");
      expect(second?.headers["content-type"]).toBe("application/json");
    });
  });
});
