import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { TokenManager, createAuthenticatedFetch, withBearer, type TokenSet } from "../src/auth";
import { createChaosFetch, json } from "./mock-chaos";

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Refresh function that counts calls and resolves after a tick. */
function countingRefresh(prefix = "tok", delay = 5): { refresh: () => Promise<TokenSet>; calls: () => number } {
  let calls = 0;
  return {
    refresh: async () => {
      calls += 1;
      const n = calls;
      await sleep(delay);
      return { token: `${prefix}-${n}` };
    },
    calls: () => calls,
  };
}

describe("oauth: single-flight refresh", () => {
  test("20 concurrent get() calls produce exactly one refresh", async () => {
    const counter = countingRefresh();
    const manager = new TokenManager({ refresh: counter.refresh });
    const tokens = await Promise.all(Array.from({ length: 20 }, () => manager.get()));
    expect(counter.calls()).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("tok-1");
    expect(manager.refreshCount).toBe(1);
  });

  test("a later get() reuses the cached token without refreshing", async () => {
    const counter = countingRefresh();
    const manager = new TokenManager({ refresh: counter.refresh });
    await manager.get();
    await manager.get();
    await manager.get();
    expect(counter.calls()).toBe(1);
    expect(manager.peek()).toBe("tok-1");
  });

  test("an expired token triggers exactly one new refresh", async () => {
    let clock = 1_000_000;
    let calls = 0;
    const manager = new TokenManager({
      initial: { token: "stale", expiresAt: 1_000_100 },
      now: () => clock,
      skewMs: 0,
      refresh: async () => {
        calls += 1;
        return { token: "fresh", expiresAt: clock + 60_000 };
      },
    });
    expect(await manager.get()).toBe("stale");
    clock = 1_000_200;
    const results = await Promise.all([manager.get(), manager.get(), manager.get()]);
    expect(calls).toBe(1);
    expect(results).toEqual(["fresh", "fresh", "fresh"]);
  });

  test("renew after a concurrent refresh reuses the newer generation", async () => {
    const counter = countingRefresh();
    const manager = new TokenManager({ initial: { token: "initial" }, refresh: counter.refresh });
    const seen = manager.tokenGeneration;
    const first = manager.renew(seen);
    const second = manager.renew(seen);
    const [a, b] = await Promise.all([first, second]);
    expect(counter.calls()).toBe(1);
    expect(a).toBe(b);
    expect(a).toBe("tok-1");
  });

  test("renew with a stale generation refreshes again", async () => {
    const counter = countingRefresh();
    const manager = new TokenManager({ refresh: counter.refresh });
    await manager.get();
    const firstGeneration = manager.tokenGeneration;
    await manager.renew(firstGeneration);
    expect(counter.calls()).toBe(2);
    expect(manager.tokenGeneration).toBe(2);
  });

  test("a rejected refresh clears the in-flight slot for the next caller", async () => {
    let calls = 0;
    const manager = new TokenManager({
      refresh: async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error("identity provider unavailable");
        }
        return { token: "recovered" };
      },
    });
    await expect(manager.get()).rejects.toThrow("identity provider unavailable");
    await expect(manager.get()).resolves.toBe("recovered");
    expect(calls).toBe(2);
  });

  test("an empty token from the provider is rejected", async () => {
    const manager = new TokenManager({ refresh: async () => ({ token: "" }) });
    await expect(manager.get()).rejects.toThrow("empty access token");
    expect(manager.peek()).toBeUndefined();
  });

  test("concurrent waiters all receive the same rejection", async () => {
    const manager = new TokenManager({
      refresh: async () => {
        await sleep(2);
        throw new Error("boom");
      },
    });
    const settled = await Promise.allSettled([manager.get(), manager.get(), manager.get()]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
  });

  test("refreshCount ignores shared waiters", async () => {
    const counter = countingRefresh("shared", 3);
    const manager = new TokenManager({ refresh: counter.refresh });
    await Promise.all(Array.from({ length: 10 }, () => manager.get()));
    expect(manager.refreshCount).toBe(1);
    expect(counter.calls()).toBe(1);
  });
});

describe("oauth: authenticated fetch", () => {
  test("attaches the bearer token to every request", async () => {
    const { fetch, calls } = createChaosFetch([json({}), json({})]);
    const manager = new TokenManager({ refresh: async () => ({ token: "abc" }) });
    const authed = createAuthenticatedFetch(fetch, manager);
    await authed("https://management.azure.com/x", { method: "GET" });
    await authed("https://management.azure.com/y", { method: "GET" });
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer abc", "Bearer abc"]);
  });

  test("a single 401 triggers one shared refresh and one retry", async () => {
    const { fetch, calls } = createChaosFetch([json({}, 401), json({ ok: true })]);
    const counter = countingRefresh("race");
    const manager = new TokenManager({ initial: { token: "old" }, refresh: counter.refresh });
    const authed = createAuthenticatedFetch(fetch, manager);
    const response = await authed("https://management.azure.com/x", { method: "GET" });
    expect(response.status).toBe(200);
    expect(counter.calls()).toBe(1);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer old", "Bearer race-1"]);
  });

  test("ten concurrent 401s collapse into a single refresh", async () => {
    const { fetch, calls } = createChaosFetch(
      Array.from({ length: 10 }, () => json({}, 401)),
      json({ ok: true })
    );
    const counter = countingRefresh("burst", 8);
    const manager = new TokenManager({ initial: { token: "old" }, refresh: counter.refresh });
    const authed = createAuthenticatedFetch(fetch, manager);
    const responses = await Promise.all(
      Array.from({ length: 10 }, () => authed("https://management.azure.com/x", { method: "GET" }))
    );
    expect(counter.calls()).toBe(1);
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(calls).toHaveLength(20);
    const auth = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(auth.has("Bearer burst-1")).toBe(true);
  });

  test("a non-401 response is returned untouched", async () => {
    const { fetch, calls } = createChaosFetch([json({ error: { code: "Server" } }, 503)]);
    const counter = countingRefresh();
    const manager = new TokenManager({ initial: { token: "keep" }, refresh: counter.refresh });
    const authed = createAuthenticatedFetch(fetch, manager);
    const response = await authed("https://management.azure.com/x", { method: "GET" });
    expect(response.status).toBe(503);
    expect(counter.calls()).toBe(0);
    expect(calls).toHaveLength(1);
  });

  test("a 401 that persists after refresh is surfaced, not looped", async () => {
    const unauthorized = json({}, 401);
    const { fetch, calls } = createChaosFetch([unauthorized], unauthorized);
    const counter = countingRefresh("loop");
    const manager = new TokenManager({ initial: { token: "old" }, refresh: counter.refresh });
    const authed = createAuthenticatedFetch(fetch, manager);
    const response = await authed("https://management.azure.com/x", { method: "GET" });
    expect(response.status).toBe(401);
    expect(calls).toHaveLength(2);
    expect(counter.calls()).toBe(1);
  });

  test("the authenticated fetch drives the full SDK pipeline", async () => {
    const { fetch, calls } = createChaosFetch([json({}, 401), json({ value: [] })]);
    const manager = new TokenManager({ initial: { token: "sdk-old" }, refresh: async () => ({ token: "sdk-new" }) });
    const client = new OrchidClient({ fetch: createAuthenticatedFetch(fetch, manager), maxRetries: 0 });
    const result = await client.storageSyncServicesListBySubscription({ subscriptionId: "sub" });
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer sdk-new");
  });

  test("withBearer rejects CRLF tokens and preserves existing headers", () => {
    expect(() => withBearer({ headers: { "X-Trace": "1" } }, "bad\r\ntoken")).toThrow("Invalid CRLF sequence");
    const init = withBearer({ headers: { "X-Trace": "1" }, method: "GET" }, "good");
    const headers = new Headers(init.headers);
    expect(headers.get("X-Trace")).toBe("1");
    expect(headers.get("Authorization")).toBe("Bearer good");
    expect(init.method).toBe("GET");
  });

  test("the SDK transport never leaks the refreshed token on failure", async () => {
    const inner: FetchLike = async () => {
      throw new Error("proxy rejected Bearer sdk-secret");
    };
    const manager = new TokenManager({ refresh: async () => ({ token: "sdk-secret" }) });
    const client = new OrchidClient({ fetch: createAuthenticatedFetch(inner, manager), maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain("sdk-secret");
    expect(message).toContain("[redacted]");
  });
});
