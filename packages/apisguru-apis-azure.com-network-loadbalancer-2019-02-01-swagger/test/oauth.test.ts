import { describe, expect, test } from "bun:test";
import { OrchidClient, TokenCache, type FetchLike } from "../src/client";

const SECRET = "eyJhbGciOiJIUzI1NiJ9.super-secret-token";

const BASE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  loadBalancerName: "lb",
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("OAuth refresh races", () => {
  test("a burst of concurrent callers triggers exactly one refresh", async () => {
    let refreshes = 0;
    const cache = new TokenCache(async () => {
      refreshes += 1;
      await delay(5);
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all(Array.from({ length: 20 }, () => cache.get()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
  });

  test("sequential bursts refresh once per burst", async () => {
    let refreshes = 0;
    const cache = new TokenCache(async () => {
      refreshes += 1;
      await delay(1);
      return `token-${refreshes}`;
    });
    await Promise.all([cache.get(), cache.get()]);
    await Promise.all([cache.get(), cache.get(), cache.get()]);
    await cache.get();
    expect(refreshes).toBe(3);
  });

  test("callers arriving during an in-flight refresh join it", async () => {
    let refreshes = 0;
    let release: () => void = () => undefined;
    const cache = new TokenCache(() => {
      refreshes += 1;
      return new Promise<string>((resolve) => {
        release = () => resolve(`token-${refreshes}`);
      });
    });
    const first = cache.get();
    await delay(0);
    const second = cache.get();
    const third = cache.get();
    release();
    expect(await Promise.all([first, second, third])).toEqual(["token-1", "token-1", "token-1"]);
    expect(refreshes).toBe(1);
  });

  test("a rejected refresh is not memoised and every waiter sees the failure", async () => {
    let attempts = 0;
    const cache = new TokenCache(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error(`refresh failed for Bearer ${SECRET}`);
      return "good-token";
    });
    const results = await Promise.allSettled([cache.get(), cache.get(), cache.get()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    await expect(cache.get()).resolves.toBe("good-token");
    expect(attempts).toBe(2);
  });

  test("refresh errors are redacted for every waiter", async () => {
    const cache = new TokenCache(async () => {
      throw new Error(`401 Bearer ${SECRET}`);
    });
    const error = await cache.get().catch((err: unknown) => err);
    expect((error as Error).message).not.toContain(SECRET);
    expect((error as Error).message).toContain("[redacted]");
  });

  test("a throwing non-Error value is stringified and redacted", async () => {
    const cache = new TokenCache(() => Promise.reject(`Bearer ${SECRET}`));
    const error = await cache.get().catch((err: unknown) => err);
    expect((error as Error).message).not.toContain(SECRET);
    expect((error as Error).message).toContain("[redacted]");
  });

  test("a token fetched mid-flight is reused by a request that starts later", async () => {
    let refreshes = 0;
    const cache = new TokenCache(async () => {
      refreshes += 1;
      await delay(2);
      return `token-${refreshes}`;
    });
    const [a, b] = await Promise.all([cache.get(), cache.get()]);
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return new Response(JSON.stringify({ value: [] }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: a });
    await client.loadBalancers.list(BASE);
    expect(a).toBe(b);
    expect(seen).toEqual([`Bearer ${a}`]);
    expect(refreshes).toBe(1);
  });

  test("concurrent SDK requests share one token snapshot", async () => {
    let refreshes = 0;
    const cache = new TokenCache(async () => {
      refreshes += 1;
      await delay(1);
      return `token-${refreshes}`;
    });
    const token = await Promise.all([cache.get(), cache.get()]).then((values) => values[0] ?? "");
    const headers: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      headers.push(new Headers(init?.headers).get("Authorization") ?? "");
      return new Response(JSON.stringify({ value: [] }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token });
    await Promise.all([
      client.probes.list(BASE),
      client.loadBalancingRules.list(BASE),
      client.networkInterfaces.list(BASE),
    ]);
    expect(refreshes).toBe(1);
    expect(new Set(headers)).toEqual(new Set([`Bearer token-1`]));
  });
});
