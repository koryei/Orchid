import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { TokenStore, createOAuthFetch } from "../src/oauth";
import { GATEWAY_BODY, GATEWAY_PARAMS, delay, json, mockFetch } from "./helpers";

function countingProvider(tokens: readonly string[], delayMs = 5): {
  provider: () => Promise<string>;
  calls: () => number;
} {
  let count = 0;
  return {
    calls: () => count,
    provider: async () => {
      const index = count;
      count += 1;
      await delay(delayMs);
      return tokens[Math.min(index, tokens.length - 1)] ?? "token-fallback";
    },
  };
}

describe("oauth: single-flight refresh", () => {
  test("concurrent callers share exactly one provider round-trip", async () => {
    const { provider, calls } = countingProvider(["token-1"]);
    const store = new TokenStore(provider);
    const results = await Promise.all(Array.from({ length: 25 }, () => store.get()));
    expect(new Set(results)).toEqual(new Set(["token-1"]));
    expect(calls()).toBe(1);
    expect(store.refreshes).toBe(1);
    expect(store.current).toBe("token-1");
  });

  test("a cached token is reused without touching the provider", async () => {
    const { provider, calls } = countingProvider(["token-1"]);
    const store = new TokenStore(provider, "seed");
    expect(await store.get()).toBe("seed");
    expect(await store.get()).toBe("seed");
    expect(calls()).toBe(0);
  });

  test("forced refresh starts a new round-trip after the first settles", async () => {
    const { provider, calls } = countingProvider(["token-1", "token-2"]);
    const store = new TokenStore(provider);
    expect(await store.get()).toBe("token-1");
    expect(await store.get(true)).toBe("token-2");
    expect(calls()).toBe(2);
  });

  test("forced refresh joins an in-flight refresh instead of racing it", async () => {
    const { provider, calls } = countingProvider(["token-1"]);
    const store = new TokenStore(provider);
    const first = store.get();
    const second = store.get(true);
    const third = store.refreshIfStale(undefined);
    expect(await Promise.all([first, second, third])).toEqual(["token-1", "token-1", "token-1"]);
    expect(calls()).toBe(1);
  });

  test("refreshIfStale reuses a token that another caller already refreshed", async () => {
    const { provider, calls } = countingProvider(["token-2"]);
    const store = new TokenStore(provider, "token-1");
    expect(await store.refreshIfStale("token-1")).toBe("token-2");
    expect(await store.refreshIfStale("token-1")).toBe("token-2");
    expect(calls()).toBe(1);
  });

  test("invalidate only drops the rejected token", async () => {
    const { provider } = countingProvider(["token-2"]);
    const store = new TokenStore(provider, "token-1");
    store.invalidate("stale");
    expect(store.current).toBe("token-1");
    store.invalidate("token-1");
    expect(store.current).toBeUndefined();
  });

  test("a failed refresh clears the lock so the next caller retries", async () => {
    let attempts = 0;
    const store = new TokenStore(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("identity endpoint down");
      }
      return "token-ok";
    });
    await expect(store.get()).rejects.toThrow("identity endpoint down");
    expect(store.pending).toBe(false);
    expect(await store.get()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("an empty provider token is rejected", async () => {
    const store = new TokenStore(async () => "");
    await expect(store.get()).rejects.toThrow("empty token");
    expect(store.current).toBeUndefined();
    expect(store.pending).toBe(false);
  });

  test("pending reports the in-flight window", async () => {
    const { provider } = countingProvider(["token-1"], 10);
    const store = new TokenStore(provider);
    const inFlight = store.get();
    expect(store.pending).toBe(true);
    await inFlight;
    expect(store.pending).toBe(false);
  });
});

describe("oauth: 401 replay through the SDK", () => {
  test("a 401 triggers one refresh and the request is replayed with the new token", async () => {
    const provider = countingProvider(["token-2"]);
    const { fetch, calls } = mockFetch((call, request) =>
      request.headers.get("Authorization") === "Bearer token-1" && call === 1
        ? json({ code: "ExpiredAuthenticationToken" }, 401)
        : json(GATEWAY_BODY)
    );
    const store = new TokenStore(provider.provider, "token-1");
    const client = new OrchidClient({ fetch: createOAuthFetch(store, fetch), maxRetries: 0 });
    expect(await client.get(GATEWAY_PARAMS)).toEqual(GATEWAY_BODY);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
    expect(provider.calls()).toBe(1);
  });

  test("a second 401 is surfaced instead of looping forever", async () => {
    const provider = countingProvider(["token-2", "token-3"]);
    const { fetch, calls } = mockFetch(() => json({ code: "ExpiredAuthenticationToken" }, 401));
    const store = new TokenStore(provider.provider, "token-1");
    const client = new OrchidClient({ fetch: createOAuthFetch(store, fetch), maxRetries: 0 });
    await expect(client.get(GATEWAY_PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(2);
    expect(provider.calls()).toBe(1);
  });

  test("non-401 responses pass straight through", async () => {
    const provider = countingProvider(["token-1"]);
    const { fetch } = mockFetch(() => json(GATEWAY_BODY));
    const store = new TokenStore(provider.provider, "token-1");
    const client = new OrchidClient({ fetch: createOAuthFetch(store, fetch) });
    expect(await client.get(GATEWAY_PARAMS)).toEqual(GATEWAY_BODY);
    expect(provider.calls()).toBe(0);
  });

  test("parallel 401s share a single refresh", async () => {
    const provider = countingProvider(["token-2"], 10);
    const { fetch, calls } = mockFetch((_call, request) =>
      request.headers.get("Authorization") === "Bearer token-1"
        ? json({ code: "ExpiredAuthenticationToken" }, 401)
        : json(GATEWAY_BODY)
    );
    const store = new TokenStore(provider.provider, "token-1");
    const client = new OrchidClient({ fetch: createOAuthFetch(store, fetch), maxRetries: 0 });
    const results = await Promise.all([
      client.get(GATEWAY_PARAMS),
      client.get(GATEWAY_PARAMS),
      client.get(GATEWAY_PARAMS),
      client.get(GATEWAY_PARAMS),
    ]);
    expect(results).toEqual([GATEWAY_BODY, GATEWAY_BODY, GATEWAY_BODY, GATEWAY_BODY]);
    expect(provider.calls()).toBe(1);
    expect(calls.filter((call) => call.headers.get("Authorization") === "Bearer token-2")).toHaveLength(4);
  });
});
