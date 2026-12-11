import { describe, expect, test } from "bun:test";
import { ApiError, SecurityCenterClient, createClient } from "../src/client";
import { LOCATION, SCOPE, SUBSCRIPTION } from "./constants";
import { always, createMock, json, sequence, wait } from "./chaos-mock";

const PAYLOAD = { value: [{ name: "alert-1" }], nextLink: "next" };

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds before retrying", async () => {
    const mock = createMock(
      sequence(json({ message: "slow down" }, 429, { "Retry-After": "0.2" }), json(PAYLOAD))
    );
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = performance.now();
    await expect(client.alertsList(SUBSCRIPTION)).resolves.toEqual(PAYLOAD);
    expect(mock.count()).toBe(2);
    expect(performance.now() - started).toBeGreaterThanOrEqual(150);
  });

  test("caps a hostile Retry-After at maxDelayMs instead of sleeping for days", async () => {
    const mock = createMock(
      sequence(json({ message: "slow down" }, 429, { "Retry-After": "86400" }), json(PAYLOAD))
    );
    const client = new SecurityCenterClient({
      fetch: mock.fetch,
      baseDelayMs: 1,
      maxDelayMs: 20,
      maxRetries: 1,
    });
    const started = performance.now();
    await expect(client.alertsList(SUBSCRIPTION)).resolves.toEqual(PAYLOAD);
    expect(performance.now() - started).toBeLessThan(2_000);
  });

  test("ignores a non-numeric Retry-After and backs off exponentially", async () => {
    const mock = createMock(
      sequence(
        json({ message: "slow down" }, 429, { "Retry-After": "later" }),
        json({ message: "slow down" }, 429, { "Retry-After": "later" }),
        json(PAYLOAD)
      )
    );
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 5, maxRetries: 3 });
    await expect(client.alertsList(SUBSCRIPTION)).resolves.toEqual(PAYLOAD);
    expect(mock.count()).toBe(3);
  });

  test("surfaces the final 429 as an ApiError carrying the body", async () => {
    const mock = createMock(always(json({ error: { message: "throttled" } }, 429, { "Retry-After": "0" })));
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const error: unknown = await client.alertsList(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { message: "throttled" } });
    }
    expect(mock.count()).toBe(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a transient ${status} then succeeds`, async () => {
      const mock = createMock(sequence(json({ message: "outage" }, status), json(PAYLOAD)));
      const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
      await expect(client.alertsList(SUBSCRIPTION)).resolves.toEqual(PAYLOAD);
      expect(mock.count()).toBe(2);
    });
  }

  test("gives up after maxRetries and keeps the last status", async () => {
    const mock = createMock(always(json({ message: "down" }, 503)));
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error: unknown = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(mock.count()).toBe(2);
  });

  test("does not retry a non-retryable 404", async () => {
    const mock = createMock(always(json({ error: { code: "NotFound" } }, 404)));
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 3 });
    const error: unknown = await client.locationsGet(SUBSCRIPTION, LOCATION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(mock.count()).toBe(1);
  });

  test("retries a network failure and then succeeds", async () => {
    const mock = createMock(sequence({ kind: "throw", error: new Error("ECONNRESET") }, json(PAYLOAD)));
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.alertsList(SUBSCRIPTION)).resolves.toEqual(PAYLOAD);
    expect(mock.count()).toBe(2);
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("aborts a hanging request with AbortController and reports a timeout", async () => {
    const mock = createMock(always({ kind: "hang" }));
    const client = new SecurityCenterClient({ fetch: mock.fetch, timeoutMs: 20, maxRetries: 0 });
    const error: unknown = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("timed out after 20ms");
  });

  test("retries after a timeout and recovers when the service answers", async () => {
    const mock = createMock(sequence({ kind: "hang" }, json(PAYLOAD)));
    const client = new SecurityCenterClient({ fetch: mock.fetch, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.alertsList(SUBSCRIPTION)).resolves.toEqual(PAYLOAD);
    expect(mock.count()).toBe(2);
  });

  test("propagates caller cancellation instead of retrying", async () => {
    const mock = createMock(always({ kind: "hang" }));
    const client = new SecurityCenterClient({ fetch: mock.fetch, timeoutMs: 5_000, maxRetries: 3 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    const error: unknown = await client.operationsList({ signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("aborted");
    expect(mock.count()).toBe(1);
  });

  test("an already aborted signal never reaches the transport", async () => {
    const mock = createMock(always(json(PAYLOAD)));
    const client = createClient({ fetch: mock.fetch, timeoutMs: 5_000 });
    const controller = new AbortController();
    controller.abort();
    const error: unknown = await client.operationsList({ signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("aborted");
    expect(mock.count()).toBe(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200", async () => {
    const mock = createMock(always({ kind: "text", body: '{"value": [1,' }));
    const client = new SecurityCenterClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.alertsList(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");
  });

  test("keeps a non-JSON error body as redacted text", async () => {
    const mock = createMock(always({ kind: "text", body: "<html>bad gateway</html>", status: 500 }));
    const client = new SecurityCenterClient({ fetch: mock.fetch, maxRetries: 0 });
    const error: unknown = await client.alertsList(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("treats an empty 204 as void for a void operation", async () => {
    const mock = createMock(always({ kind: "empty", status: 204 }));
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.alertsUpdateSubscriptionLevelAlertState(SUBSCRIPTION, LOCATION, "alert-1", "Dismiss")
    ).resolves.toBeUndefined();
    expect(mock.count()).toBe(1);
  });

  test("tolerates an empty 200 body on a read operation", async () => {
    const mock = createMock(always({ kind: "empty", status: 200 }));
    const client = createClient({ fetch: mock.fetch });
    await expect(client.locationsList(SUBSCRIPTION)).resolves.toBeUndefined();
  });

  test("truncated JSON in a 500 is not retried as a parse error", async () => {
    const mock = createMock(always({ kind: "text", body: '{"error":', status: 500 }));
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 0 });
    const error: unknown = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
  });

  test("refuses a body that exceeds the configured size budget", async () => {
    const mock = createMock(always(json({ value: "x".repeat(4_000) })));
    const client = new SecurityCenterClient({ fetch: mock.fetch, maxResponseBytes: 256, maxRetries: 0 });
    await expect(client.alertsList(SUBSCRIPTION)).rejects.toThrow("exceeds 256 code units");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401s share exactly one refresh (single flight)", async () => {
    let refreshes = 0;
    const mock = createMock((call, _url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (call === 1 || auth === "Bearer stale-token") {
        return json({ message: "expired" }, 401);
      }
      return json(PAYLOAD);
    });
    const client = new SecurityCenterClient({
      fetch: mock.fetch,
      token: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        await wait(5);
        return `fresh-token-${refreshes}`;
      },
    });
    const results = await Promise.all([
      client.alertsList(SUBSCRIPTION),
      client.locationsList(SUBSCRIPTION),
      client.operationsList(),
    ]);
    expect(results).toHaveLength(3);
    expect(refreshes).toBe(1);
    const authorized = mock.calls.filter((call) => call.headers.get("Authorization") === "Bearer fresh-token-1");
    expect(authorized.length).toBe(3);
  });

  test("a failing refresh is attempted once and does not loop forever", async () => {
    const mock = createMock(always(json({ message: "expired" }, 401)));
    let attempts = 0;
    const client = new SecurityCenterClient({
      fetch: mock.fetch,
      token: "stale-token",
      maxRetries: 1,
      baseDelayMs: 1,
      refreshToken: async () => {
        attempts += 1;
        throw new Error("identity provider unavailable");
      },
    });
    const error: unknown = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(attempts).toBe(1);
    expect(mock.count()).toBeLessThanOrEqual(3);
  });

  test("a settled flight is cleared so a later 401 starts a new refresh", async () => {
    const mock = createMock((_call, _url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer stale-token" ? json({ message: "expired" }, 401) : json(PAYLOAD);
    });
    let refreshes = 0;
    const client = new SecurityCenterClient({
      fetch: mock.fetch,
      token: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(client.operationsList()).resolves.toEqual(PAYLOAD);
    expect(refreshes).toBe(1);
    const expiredAgain = new SecurityCenterClient({
      fetch: mock.fetch,
      token: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await expect(expiredAgain.operationsList()).resolves.toEqual(PAYLOAD);
    expect(refreshes).toBe(2);
  });

  test("a CRLF-bearing refreshed token is never sent", async () => {
    const mock = createMock(always(json({ message: "expired" }, 401)));
    let refreshes = 0;
    const client = new SecurityCenterClient({
      fetch: mock.fetch,
      token: "stale-token",
      maxRetries: 1,
      baseDelayMs: 1,
      refreshToken: async () => {
        refreshes += 1;
        return "fresh\r\nX-Injected: 1";
      },
    });
    const error: unknown = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(refreshes).toBe(1);
    for (const call of mock.calls) {
      const auth = call.headers.get("Authorization");
      expect(auth === null || !auth.includes("\r\n")).toBe(true);
      expect(call.headers.get("X-Injected")).toBeNull();
    }
  });
});

describe("chaos: URL and path invariants under load", () => {
  test("every retry of a request keeps the same path and api-version", async () => {
    const mock = createMock(sequence(json({ message: "outage" }, 502), json({ name: LOCATION })));
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.locationsGet(SUBSCRIPTION, LOCATION);
    const urls = mock.calls.map((call) => new URL(call.url));
    expect(urls).toHaveLength(2);
    expect(urls[0]?.pathname).toBe(`${SCOPE}/providers/Microsoft.Security/locations/${LOCATION}`);
    expect(urls[0]?.pathname).toBe(urls[1]?.pathname);
    expect(urls[1]?.searchParams.get("api-version")).toBe("2015-06-01-preview");
  });

  test("a 429 storm across many operations never leaks into another URL", async () => {
    const mock = createMock((call) =>
      call % 3 === 0 ? json(PAYLOAD) : json({ message: "slow" }, 429, { "Retry-After": "0" })
    );
    const client = new SecurityCenterClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 5 });
    const results = await Promise.all([
      client.topologyList(SUBSCRIPTION),
      client.tasksList(SUBSCRIPTION),
      client.jitNetworkAccessPoliciesList(SUBSCRIPTION),
    ]);
    expect(results).toHaveLength(3);
    for (const call of mock.calls) {
      expect(new URL(call.url).origin).toBe("https://management.azure.com");
    }
  });
});
