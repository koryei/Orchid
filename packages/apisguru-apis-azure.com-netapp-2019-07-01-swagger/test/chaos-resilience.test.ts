import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import {
  DEFAULT_RETRY_POLICY,
  backoffDelay,
  createAttemptContext,
  createResilientFetch,
  nextDelay,
  parseRetryAfter,
} from "../src/resilience";
import { TokenProvider } from "../src/secure";
import { SingleFlight } from "../src/security";
import { startMockServer, type MockServer } from "./mock";

let server: MockServer;

beforeEach(() => {
  server = startMockServer();
});

afterEach(() => {
  server.stop();
});

const forward: FetchLike = (input, init) => fetch(input, init);

describe("resilience: Retry-After parsing", () => {
  test("reads delta-seconds", () => {
    expect(parseRetryAfter("30")).toBe(30_000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter(" 2 ")).toBe(2_000);
  });

  test("reads an HTTP-date relative to the injected clock", () => {
    const now = Date.parse("2015-10-21T07:28:00Z");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:30 GMT", now)).toBe(30_000);
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:27:00 GMT", now)).toBe(0);
  });

  test("rejects absent, negative and unparsable hints", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("-5")).toBeNull();
    expect(parseRetryAfter("soon-ish")).toBeNull();
  });
});

describe("resilience: backoff", () => {
  test("doubles per attempt and respects the cap", () => {
    const policy = { ...DEFAULT_RETRY_POLICY, baseDelayMs: 10, maxDelayMs: 25 };
    expect(backoffDelay(0, policy)).toBe(10);
    expect(backoffDelay(1, policy)).toBe(20);
    expect(backoffDelay(2, policy)).toBe(25);
    expect(backoffDelay(9, policy)).toBe(25);
  });

  test("prefers the server hint but never exceeds the cap", () => {
    const policy = { ...DEFAULT_RETRY_POLICY, baseDelayMs: 5, maxDelayMs: 100 };
    expect(nextDelay(0, "0.01", policy)).toBe(10);
    expect(nextDelay(0, "60", policy)).toBe(100);
    expect(nextDelay(1, null, policy)).toBe(10);
  });
});

describe("resilience: attempt context", () => {
  test("is already aborted when the caller signal is", () => {
    const caller = new AbortController();
    caller.abort();
    const context = createAttemptContext(1_000, caller.signal);
    expect(context.signal.aborted).toBe(true);
    expect(context.didTimeOut()).toBe(false);
    context.dispose();
  });

  test("distinguishes a timeout from a caller cancellation", async () => {
    const caller = new AbortController();
    const context = createAttemptContext(5, caller.signal);
    await Bun.sleep(20);
    expect(context.signal.aborted).toBe(true);
    expect(context.didTimeOut()).toBe(true);

    const other = new AbortController();
    const second = createAttemptContext(1_000, other.signal);
    other.abort();
    expect(second.signal.aborted).toBe(true);
    expect(second.didTimeOut()).toBe(false);
    second.dispose();
    context.dispose();
  });
});

describe("resilience: resilient fetch", () => {
  test("retries 429/502/503/504 then returns the success", async () => {
    server.enqueue(
      { status: 429, body: "{}", headers: { "Retry-After": "0" } },
      { status: 502, body: "{}" },
      { status: 503, body: "{}" },
      { status: 504, body: "{}" },
      { status: 200, body: JSON.stringify({ ok: true }) }
    );
    const seen: number[] = [];
    const resilient = createResilientFetch(forward, {
      maxRetries: 4,
      baseDelayMs: 1,
      onRetry: (info) => seen.push(info.status ?? 0),
    });
    const response = await resilient(new URL(`${server.origin}/providers/Microsoft.NetApp/operations`));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(server.requests).toHaveLength(5);
    expect(seen).toEqual([429, 502, 503, 504]);
  });

  test("honours an HTTP-date Retry-After", async () => {
    server.enqueue(
      {
        status: 429,
        body: "{}",
        headers: { "Retry-After": new Date(Date.now() + 60).toUTCString() },
      },
      { status: 200, body: "{}" }
    );
    const resilient = createResilientFetch(forward, { maxRetries: 1, baseDelayMs: 1, maxDelayMs: 200 });
    const response = await resilient(new URL(`${server.origin}/x`));
    expect(response.status).toBe(200);
    expect(server.requests).toHaveLength(2);
  });

  test("returns the last retryable response when retries run out", async () => {
    server.setFallback({ status: 503, body: JSON.stringify({ message: "down" }) });
    const resilient = createResilientFetch(forward, { maxRetries: 2, baseDelayMs: 1 });
    const response = await resilient(new URL(`${server.origin}/x`));
    expect(response.status).toBe(503);
    expect(server.requests).toHaveLength(3);
  });

  test("never retries an already-aborted caller signal", async () => {
    const caller = new AbortController();
    caller.abort();
    const resilient = createResilientFetch(forward, { maxRetries: 3, baseDelayMs: 1 });
    await expect(resilient(new URL(`${server.origin}/x`), { signal: caller.signal })).rejects.toThrow(
      "Request aborted by caller"
    );
    expect(server.requests).toHaveLength(0);
  });

  test("stops instead of retrying when the caller aborts mid-flight", async () => {
    server.setFallback({ status: 200, body: "{}", delayMs: 120 });
    const caller = new AbortController();
    const resilient = createResilientFetch(forward, { maxRetries: 3, baseDelayMs: 1, timeoutMs: 5_000 });
    setTimeout(() => caller.abort(), 10);
    await expect(resilient(new URL(`${server.origin}/x`), { signal: caller.signal })).rejects.toThrow(
      "Request aborted by caller"
    );
    expect(server.requests).toHaveLength(1);
  });

  test("retries a hung attempt until the timeout budget is spent", async () => {
    server.setFallback({ status: 200, body: "{}", delayMs: 120 });
    const resilient = createResilientFetch(forward, { maxRetries: 2, baseDelayMs: 1, timeoutMs: 15 });
    await expect(resilient(new URL(`${server.origin}/x`))).rejects.toThrow("Request timed out after 15ms");
    expect(server.requests).toHaveLength(3);
  });

  test("does not retry a transport error when the policy forbids it", async () => {
    let calls = 0;
    const failing: FetchLike = async () => {
      calls += 1;
      throw new Error("socket closed");
    };
    const resilient = createResilientFetch(failing, { maxRetries: 3, retryOnTransportError: false });
    await expect(resilient(new URL(`${server.origin}/x`))).rejects.toThrow("socket closed");
    expect(calls).toBe(1);
  });

  test("passes non-retryable responses straight through", async () => {
    server.setFallback({ status: 404, body: JSON.stringify({ message: "missing" }) });
    const resilient = createResilientFetch(forward, { maxRetries: 3, baseDelayMs: 1 });
    const response = await resilient(new URL(`${server.origin}/x`));
    expect(response.status).toBe(404);
    expect(server.requests).toHaveLength(1);
  });
});

describe("chaos oauth: single-flight refresh races", () => {
  test("N concurrent callers share exactly one refresh", async () => {
    let resolveRefresh: (value: string) => void = () => undefined;
    const provider = new TokenProvider({
      ttlMs: 60_000,
      refresh: () =>
        new Promise<string>((resolve) => {
          resolveRefresh = resolve;
        }),
    });
    const waiters = Array.from({ length: 12 }, () => provider.getToken());
    expect(provider.refreshes).toBe(1);
    resolveRefresh("oauth-token");
    expect(new Set(await Promise.all(waiters))).toEqual(new Set(["oauth-token"]));
    expect(provider.refreshes).toBe(1);
  });

  test("concurrent SDK calls dispatch with one refreshed bearer token", async () => {
    server.setFallback({ status: 200, body: JSON.stringify({ value: [] }) });
    let refreshes = 0;
    const provider = new TokenProvider({
      ttlMs: 60_000,
      refresh: async () => {
        refreshes += 1;
        await Bun.sleep(5);
        return "oauth-token";
      },
    });
    const authed: FetchLike = async (input, init) => {
      const token = await provider.getToken();
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${token}`);
      return fetch(input, { ...init, headers });
    };
    const client = new OrchidClient({ baseUrl: server.origin, fetch: authed, maxRetries: 0 });
    await Promise.all([
      client.accountsList({ subscriptionId: "s", resourceGroupName: "r" }),
      client.poolsGet({ subscriptionId: "s", resourceGroupName: "r", accountName: "a", poolName: "p" }),
      client.operationsList(),
    ]);
    expect(refreshes).toBe(1);
    expect(server.requests).toHaveLength(3);
    for (const request of server.requests) {
      expect(request.headers.get("Authorization")).toBe("Bearer oauth-token");
    }
  });

  test("an expired token is refreshed once for the next wave", async () => {
    let clock = 0;
    let issued = 0;
    const provider = new TokenProvider({
      ttlMs: 100,
      now: () => clock,
      refresh: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    expect(await provider.getToken()).toBe("token-1");
    clock = 50;
    expect(await provider.getToken()).toBe("token-1");
    clock = 150;
    expect(await provider.getToken()).toBe("token-2");
    expect(provider.refreshes).toBe(2);
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let step = 0;
    const provider = new TokenProvider({
      ttlMs: 0,
      refresh: async () => {
        step += 1;
        if (step === 1) {
          return "old-token";
        }
        if (step === 2) {
          throw new Error("refresh rejected for old-token");
        }
        return "recovered-token";
      },
    });
    expect(await provider.getToken()).toBe("old-token");
    const failure = await provider.getToken().catch((err: unknown) => err);
    expect(failure instanceof Error).toBe(true);
    expect((failure as Error).message).not.toContain("old-token");
    expect((failure as Error).message).toContain("[redacted]");
    expect(await provider.getToken()).toBe("recovered-token");
    expect(provider.refreshes).toBe(3);
  });

  test("concurrent callers all observe the same refresh failure", async () => {
    let calls = 0;
    const provider = new TokenProvider({
      ttlMs: 60_000,
      refresh: async () => {
        calls += 1;
        await Bun.sleep(5);
        throw new Error("identity provider unavailable");
      },
    });
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => provider.getToken()));
    expect(calls).toBe(1);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(provider.refreshes).toBe(1);
  });

  test("an empty token is refused and never cached", async () => {
    let calls = 0;
    const provider = new TokenProvider({
      ttlMs: 60_000,
      refresh: async () => {
        calls += 1;
        return calls === 1 ? "" : "good-token";
      },
    });
    await expect(provider.getToken()).rejects.toThrow("empty token");
    expect(await provider.getToken()).toBe("good-token");
    expect(calls).toBe(2);
  });

  test("invalidate forces the next caller to refresh", async () => {
    let issued = 0;
    const provider = new TokenProvider({
      ttlMs: 60_000,
      refresh: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    expect(await provider.getToken()).toBe("token-1");
    provider.invalidate();
    expect(await provider.getToken()).toBe("token-2");
    expect(provider.refreshes).toBe(2);
  });

  test("SingleFlight releases the lock after a rejection", async () => {
    let runs = 0;
    const flight = new SingleFlight(async () => {
      runs += 1;
      if (runs === 1) {
        throw new Error("first flight failed");
      }
      return runs;
    });
    await expect(flight.run()).rejects.toThrow("first flight failed");
    const coalesced = await Promise.all([flight.run(), flight.run()]);
    expect(coalesced).toEqual([2, 2]);
    expect(runs).toBe(2);
  });
});
