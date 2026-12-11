import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { SingleFlightTokenProvider } from "./auth";
import { delay, jsonResponse, passThroughFetch, startChaosServer } from "./chaos-mock";

/** Refresh implementation that counts calls and resolves after a delay. */
function countingRefresh(ms = 10): {
  refresh: (stale: string | undefined) => Promise<string>;
  calls: () => number;
} {
  let count = 0;
  return {
    calls: () => count,
    refresh: async () => {
      count += 1;
      const n = count;
      await delay(ms);
      return `token-${n}`;
    },
  };
}

describe("OAuth single-flight refresh", () => {
  test("collapses 50 concurrent callers into exactly one refresh", async () => {
    const counter = countingRefresh();
    const provider = new SingleFlightTokenProvider({ refresh: counter.refresh });
    const tokens = await Promise.all(Array.from({ length: 50 }, () => provider.getToken()));
    expect(counter.calls()).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(provider.refreshCount).toBe(1);
  });

  test("serves the cached token until it expires", async () => {
    let now = 1_000;
    const counter = countingRefresh(1);
    const provider = new SingleFlightTokenProvider({
      refresh: counter.refresh,
      ttlMs: 100,
      clock: () => now,
    });
    expect(await provider.getToken()).toBe("token-1");
    now = 1_050;
    expect(await provider.getToken()).toBe("token-1");
    expect(counter.calls()).toBe(1);
    now = 1_101;
    expect(await provider.getToken()).toBe("token-2");
    expect(counter.calls()).toBe(2);
  });

  test("does not cache a failed refresh", async () => {
    let attempts = 0;
    const provider = new SingleFlightTokenProvider({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("identity endpoint unavailable");
        }
        return "token-ok";
      },
    });
    await expect(provider.getToken()).rejects.toThrow("identity endpoint unavailable");
    expect(provider.peek()).toBeUndefined();
    await expect(provider.getToken()).resolves.toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("all concurrent callers observe the same rejection", async () => {
    let attempts = 0;
    const provider = new SingleFlightTokenProvider({
      refresh: async () => {
        attempts += 1;
        await delay(5);
        throw new Error("401 from identity");
      },
    });
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () => provider.getToken())
    );
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("invalidate forces the next caller to refresh, one at a time", async () => {
    const counter = countingRefresh(5);
    const provider = new SingleFlightTokenProvider({ refresh: counter.refresh });
    expect(await provider.getToken()).toBe("token-1");
    provider.invalidate();
    const raced = await Promise.all([
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
    ]);
    expect(counter.calls()).toBe(2);
    expect(new Set(raced)).toEqual(new Set(["token-2"]));
  });

  test("forceRefresh bypasses a still-valid cached token", async () => {
    const counter = countingRefresh(1);
    const provider = new SingleFlightTokenProvider({ refresh: counter.refresh, ttlMs: 60_000 });
    await provider.getToken();
    expect(provider.peek()).toBe("token-1");
    expect(await provider.forceRefresh()).toBe("token-2");
    expect(counter.calls()).toBe(2);
  });

  test("passes the stale token to the refresh so it can be revoked", async () => {
    const seen: (string | undefined)[] = [];
    const provider = new SingleFlightTokenProvider({
      refresh: async (stale) => {
        seen.push(stale);
        return `token-${seen.length}`;
      },
    });
    await provider.getToken();
    expect(provider.current()).toBe("token-1");
    await provider.forceRefresh();
    expect(seen).toEqual([undefined, "token-1"]);
  });

  test("forceRefresh during an in-flight refresh joins it instead of racing", async () => {
    const counter = countingRefresh(10);
    const provider = new SingleFlightTokenProvider({ refresh: counter.refresh });
    const [first, forced] = await Promise.all([
      provider.getToken(),
      delay(1).then(() => provider.forceRefresh()),
    ]);
    expect(counter.calls()).toBe(1);
    expect(forced).toBe(first);
  });

  test("refreshes once per expiry window across a long call sequence", async () => {
    let now = 0;
    const counter = countingRefresh(1);
    const provider = new SingleFlightTokenProvider({
      refresh: counter.refresh,
      ttlMs: 10,
      clock: () => now,
    });
    for (let i = 0; i < 35; i += 1) {
      await provider.getToken();
      now += 5;
    }
    expect(counter.calls()).toBe(Math.ceil(35 / 2));
  });
});

describe("OAuth race against a live mock", () => {
  test("a 401 triggers a single refresh shared by concurrent hub reads", async () => {
    let validToken = "token-1";
    let refreshHits = 0;
    const mock = startChaosServer(async (request) => {
      const auth = request.headers.get("Authorization");
      if (auth === `Bearer ${validToken}`) {
        return jsonResponse({ name: "hub", id: "/hub" });
      }
      return jsonResponse({ code: "Unauthorized", message: "expired" }, 401);
    });

    const provider = new SingleFlightTokenProvider({
      refresh: async () => {
        refreshHits += 1;
        await delay(10);
        validToken = `token-${refreshHits + 1}`;
        return validToken;
      },
    });

    const fetchWithAuth: FetchLike = async (input, init) => {
      const token = await provider.getToken();
      const headers = new Headers(init?.headers);
      headers.set("Authorization", `Bearer ${token}`);
      return fetch(input, { ...init, headers });
    };
    const client = new OrchidClient({ baseUrl: mock.url, fetch: fetchWithAuth, maxRetries: 0 });
    const scope = { subscriptionId: "s", resourceGroupName: "rg", resourceName: "hub" };
    const results = await Promise.all([
      client.iotHubResourceGet(scope),
      client.iotHubResourceGet(scope),
      client.iotHubResourceGet(scope),
    ]);
    expect(results.every((entry) => entry.name === "hub")).toBe(true);
    expect(refreshHits).toBe(1);
    expect(mock.calls).toHaveLength(3);
    mock.stop();
  });

  test("a rotated token is reused instead of refreshed per request", async () => {
    const mock = startChaosServer(() => jsonResponse({ value: [] }));
    const provider = new SingleFlightTokenProvider({
      refresh: async () => "token-static",
      ttlMs: 60_000,
    });
    const client = new OrchidClient({
      baseUrl: mock.url,
      fetch: passThroughFetch,
      accessToken: await provider.getToken(),
      maxRetries: 0,
    });
    await client.operationsList();
    await client.operationsList();
    await client.operationsList();
    expect(provider.refreshCount).toBe(1);
    expect(mock.calls.map((call) => call.headers.get("Authorization"))).toEqual([
      "Bearer token-static",
      "Bearer token-static",
      "Bearer token-static",
    ]);
    mock.stop();
  });
});
