import { describe, expect, test } from "bun:test";
import { DirectConnectClient, TokenRefresher } from "../src/client";
import { callAt, json, mockFetch, text } from "./mock";

/** A token provider that counts calls and resolves after a controllable delay. */
function deferredProvider(): {
  provider: () => Promise<string>;
  calls: () => number;
} {
  let count = 0;
  return {
    provider: async (): Promise<string> => {
      count += 1;
      const mine = count;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `Bearer token-${mine}`;
    },
    calls: () => count,
  };
}

describe("single-flight OAuth token refresh", () => {
  test("concurrent requests trigger exactly one refresh", async () => {
    const { fetch } = mockFetch(() => json({ locations: [] }));
    const deferred = deferredProvider();
    const client = new DirectConnectClient({ fetch, tokenProvider: deferred.provider });

    await Promise.all([
      client.describeLocations(),
      client.describeLocations(),
      client.describeLocations(),
      client.describeLocations(),
      client.describeLocations(),
    ]);

    expect(deferred.calls()).toBe(1);
  });

  test("every concurrent request carries the same refreshed credential", async () => {
    const { fetch, calls } = mockFetch(() => json({ lags: [] }));
    const deferred = deferredProvider();
    const client = new DirectConnectClient({ fetch, tokenProvider: deferred.provider });

    await Promise.all([client.describeLags({}), client.describeLags({}), client.describeLags({})]);

    const headers = calls.map((call) => call.headers.get("Authorization"));
    expect(headers).toEqual(["Bearer token-1", "Bearer token-1", "Bearer token-1"]);
  });

  test("the token is cached across sequential requests", async () => {
    const { fetch } = mockFetch(() => json({ locations: [] }));
    const deferred = deferredProvider();
    const client = new DirectConnectClient({ fetch, tokenProvider: deferred.provider });

    await client.describeLocations();
    await client.describeLocations();
    await client.describeLocations();

    expect(deferred.calls()).toBe(1);
  });

  test("a 401 invalidates the token so the next request refreshes again", async () => {
    let rejected = 0;
    const { fetch, calls } = mockFetch(() => {
      if (rejected === 0) {
        rejected += 1;
        return text("expired", 401);
      }
      return json({ locations: [] });
    });
    const deferred = deferredProvider();
    const client = new DirectConnectClient({
      fetch,
      tokenProvider: deferred.provider,
      maxRetries: 0,
    });

    await expect(client.describeLocations()).rejects.toThrow(/401/);
    await client.describeLocations();

    expect(deferred.calls()).toBe(2);
    expect(callAt(calls, 0).headers.get("Authorization")).toBe("Bearer token-1");
    expect(callAt(calls, 1).headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a failed refresh is not cached and the next caller retries", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("token endpoint unavailable");
      }
      return "Bearer recovered";
    };
    const { fetch } = mockFetch(() => json({ locations: [] }));
    const client = new DirectConnectClient({ fetch, tokenProvider: provider, maxRetries: 0 });

    await expect(client.describeLocations()).rejects.toThrow(/token endpoint unavailable/);
    await client.describeLocations();

    expect(attempts).toBe(2);
  });

  test("concurrent callers share a rejected refresh instead of stampeding", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      throw new Error("refresh failed");
    };
    const { fetch } = mockFetch(() => json({ locations: [] }));
    const client = new DirectConnectClient({ fetch, tokenProvider: provider, maxRetries: 0 });

    const results = await Promise.allSettled([
      client.describeLocations(),
      client.describeLocations(),
      client.describeLocations(),
    ]);

    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("TokenRefresher reports one started refresh for a concurrent burst", async () => {
    const deferred = deferredProvider();
    const refresher = new TokenRefresher(deferred.provider);

    const tokens = await Promise.all([
      refresher.get(),
      refresher.get(),
      refresher.get(),
      refresher.get(),
    ]);

    expect(tokens).toEqual([
      "Bearer token-1",
      "Bearer token-1",
      "Bearer token-1",
      "Bearer token-1",
    ]);
    expect(refresher.refreshes).toBe(1);
  });

  test("TokenRefresher refreshes again after invalidate", async () => {
    const deferred = deferredProvider();
    const refresher = new TokenRefresher(deferred.provider);

    expect(await refresher.get()).toBe("Bearer token-1");
    refresher.invalidate();
    expect(await refresher.get()).toBe("Bearer token-2");
    expect(refresher.refreshes).toBe(2);
  });

  test("a refresh racing an abort does not leak the credential into the cache", async () => {
    const controller = new AbortController();
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return `Bearer token-${attempts}`;
    };
    const { fetch } = mockFetch(() => json({ locations: [] }));
    const client = new DirectConnectClient({
      fetch,
      tokenProvider: provider,
      signal: controller.signal,
    });

    controller.abort();
    await expect(client.describeLocations()).rejects.toThrow(/aborted/i);
    expect(attempts).toBe(0);
  });

  test("explicit headers override the refreshed credential for one call", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const deferred = deferredProvider();
    const client = new DirectConnectClient({ fetch, tokenProvider: deferred.provider });

    await client.describeLocations({ headers: { Authorization: "Bearer override" } });

    expect(callAt(calls, 0).headers.get("Authorization")).toBe("Bearer override");
  });

  test("no Authorization header is sent without a token provider", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = new DirectConnectClient({ fetch });

    await client.describeLocations();

    expect(callAt(calls, 0).headers.get("Authorization")).toBeNull();
  });
});
