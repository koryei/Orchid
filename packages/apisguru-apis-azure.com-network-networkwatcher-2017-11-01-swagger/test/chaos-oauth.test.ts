/**
 * OAuth refresh race chaos tests: concurrent callers must share a single
 * in-flight refresh (single-flight), a failed refresh must not poison the
 * cache, and rotating tokens must never leak between callers.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createTokenCache } from "../src/index";
import { delay, json, startMock, type MockHandle } from "./mock-server";

const PARAMS = { subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" };

interface ProviderState {
  calls: number;
  token: string;
}

function countingProvider(state: ProviderState, latencyMs = 5): () => Promise<string> {
  return async () => {
    state.calls += 1;
    const issued = state.calls;
    await delay(latencyMs);
    state.token = `token-${issued}`;
    return state.token;
  };
}

let handle: MockHandle | undefined;

afterEach(() => {
  handle?.stop();
  handle = undefined;
});

describe("oauth: single-flight refresh", () => {
  test("20 concurrent callers share exactly one provider call", async () => {
    const state: ProviderState = { calls: 0, token: "" };
    const cache = createTokenCache(countingProvider(state));
    const tokens = await Promise.all(Array.from({ length: 20 }, () => cache.get()));
    expect(state.calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("staggered callers reuse the cached token without refreshing", async () => {
    const state: ProviderState = { calls: 0, token: "" };
    const cache = createTokenCache(countingProvider(state));
    const first = await cache.get();
    await delay(10);
    const second = await cache.get();
    expect(state.calls).toBe(1);
    expect(second).toBe(first);
  });

  test("invalidate forces exactly one new refresh shared by the next burst", async () => {
    const state: ProviderState = { calls: 0, token: "" };
    const cache = createTokenCache(countingProvider(state));
    const first = await cache.get();
    cache.invalidate();
    const burst = await Promise.all(Array.from({ length: 10 }, () => cache.get()));
    expect(state.calls).toBe(2);
    expect(new Set(burst).size).toBe(1);
    expect(burst[0]).not.toBe(first);
  });

  test("a rejected refresh is retried by the next caller instead of being cached", async () => {
    let calls = 0;
    const cache = createTokenCache(async () => {
      calls += 1;
      await delay(2);
      if (calls === 1) {
        throw new Error("refresh rejected");
      }
      return "recovered-token";
    });
    const failures = await Promise.all(
      Array.from({ length: 5 }, () => cache.get().catch((err: unknown) => err))
    );
    expect(failures.every((entry) => entry instanceof Error)).toBe(true);
    expect(calls).toBe(1);
    expect(await cache.get()).toBe("recovered-token");
    expect(calls).toBe(2);
  });

  test("concurrent callers all observe the same rejection", async () => {
    let calls = 0;
    const cache = createTokenCache(async () => {
      calls += 1;
      await delay(3);
      throw new Error("upstream 500");
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, () => cache.get().catch((err: unknown) => err))
    );
    expect(calls).toBe(1);
    expect(results.every((entry) => entry instanceof Error)).toBe(true);
  });

  test("no interleaving produces a stale token after invalidate", async () => {
    const state: ProviderState = { calls: 0, token: "" };
    const cache = createTokenCache(countingProvider(state, 2));
    const observed: string[] = [];
    await Promise.all(
      Array.from({ length: 12 }, async (_entry, index) => {
        if (index === 6) {
          cache.invalidate();
        }
        observed.push(await cache.get());
      })
    );
    expect(observed.length).toBe(12);
    expect(state.calls).toBeLessThanOrEqual(2);
    expect(new Set(observed).size).toBeLessThanOrEqual(2);
  });
});

describe("oauth: 401 re-authorisation against a live server", () => {
  test("a 401 response is surfaced and a refreshed token succeeds", async () => {
    const state: ProviderState = { calls: 0, token: "" };
    const cache = createTokenCache(countingProvider(state));
    handle = startMock((request) => {
      const auth = request.headers.get("authorization") ?? "";
      return auth === "Bearer token-2" ? json({ name: "nw1" }) : json({ code: "Unauthorized" }, 401);
    });
    const stale = await cache.get();
    await expect(
      new OrchidClient({ baseUrl: handle.baseUrl, accessToken: stale, maxRetries: 0 }).networkWatchersGet(
        PARAMS
      )
    ).rejects.toThrow("HTTP 401");
    cache.invalidate();
    const refreshed = await cache.get();
    expect(refreshed).not.toBe(stale);
    const result = await new OrchidClient({
      baseUrl: handle.baseUrl,
      accessToken: refreshed,
    }).networkWatchersGet(PARAMS);
    expect(result as unknown).toEqual({ name: "nw1" });
  });

  test("refresh under load keeps one token per request while the server rotates", async () => {
    const state: ProviderState = { calls: 0, token: "" };
    const cache = createTokenCache(countingProvider(state, 4));
    handle = startMock((request) => {
      const auth = request.headers.get("authorization");
      return auth === null ? json({ code: "Unauthorized" }, 401) : json({ seen: auth });
    });
    const baseUrl = handle.baseUrl;
    const results = await Promise.all(
      Array.from({ length: 10 }, async () => {
        const token = await cache.get();
        return new OrchidClient({ baseUrl, accessToken: token }).networkWatchersGet(PARAMS);
      })
    );
    const seen = new Set(results.map((entry) => (entry as unknown as { seen: string }).seen));
    expect(seen.size).toBe(1);
    expect(state.calls).toBe(1);
  });
});
