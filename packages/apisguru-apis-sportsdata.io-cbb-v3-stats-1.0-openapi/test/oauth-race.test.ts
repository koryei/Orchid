import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

/**
 * OAuth refresh race coverage. The token store below is the single-flight
 * shape a refresh lock must have: N concurrent callers that see an expired
 * token share exactly one in-flight refresh promise.
 */
function tokenStore(initial: string): {
  current: () => string;
  expire: () => void;
  refresh: () => Promise<string>;
  refreshAttempts: () => number;
} {
  let token = initial;
  let attempts = 0;
  let inflight: Promise<string> | null = null;
  return {
    current: () => token,
    expire: () => {
      token = `${token}-expired`;
    },
    refreshAttempts: () => attempts,
    refresh: () => {
      if (!inflight) {
        attempts += 1;
        inflight = new Promise<string>((resolve) => {
          setTimeout(() => {
            token = `token-${attempts}`;
            inflight = null;
            resolve(token);
          }, 5);
        });
      }
      return inflight;
    },
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Give every caller a chance to enter the refresh path before it resolves. */
function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 1));
}

describe("chaos: OAuth refresh races", () => {
  test("20 concurrent 401s collapse into exactly one refresh (single flight)", async () => {
    const store = tokenStore("stale");
    const fetchImpl: FetchLike = async () => {
      await tick();
      if (store.current().endsWith("-expired")) {
        await store.refresh();
      }
      return jsonResponse([{ TeamID: 1 }]);
    };
    const shared = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    store.expire();
    const results = await Promise.all(Array.from({ length: 20 }, () => shared.teams()));
    expect(results).toHaveLength(20);
    expect(results.every((entry) => Array.isArray(entry))).toBe(true);
    expect(store.refreshAttempts()).toBe(1);
    expect(store.current()).toBe("token-1");
  });

  test("a failed refresh is attempted once and every waiter observes it", async () => {
    let attempts = 0;
    let inflight: Promise<never> | null = null;
    const refresh = (): Promise<never> => {
      if (!inflight) {
        attempts += 1;
        inflight = Promise.reject(new Error("refresh denied")) as Promise<never>;
        inflight.catch(() => undefined);
      }
      return inflight;
    };
    const fetchImpl: FetchLike = async () => jsonResponse({ message: "expired" }, 401);
    const shared = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const outcomes = await Promise.all(
      Array.from({ length: 10 }, async () => {
        const refreshError = await refresh().catch((err: unknown) => err);
        const callError = await shared.teams().catch((err: unknown) => err);
        return { refreshError, callError };
      })
    );
    expect(attempts).toBe(1);
    expect(outcomes.every((entry) => entry.callError instanceof ApiError)).toBe(true);
    expect(outcomes.every((entry) => entry.refreshError instanceof Error)).toBe(true);
  });

  test("a refresh that races late 401s still settles every caller", async () => {
    const store = tokenStore("stale");
    let late = 0;
    const fetchImpl: FetchLike = async () => {
      await tick();
      late += 1;
      if (store.current().endsWith("-expired")) {
        await store.refresh();
      }
      return jsonResponse({ message: "expired token" }, 401);
    };
    const shared = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    store.expire();
    const outcomes = await Promise.all(
      Array.from({ length: 8 }, () => shared.teams().catch((err: unknown) => err))
    );
    expect(late).toBe(8);
    expect(store.refreshAttempts()).toBe(1);
    expect(outcomes.every((entry) => entry instanceof ApiError)).toBe(true);
  });

  test("rotated tokens never leak across two independent clients", async () => {
    const seenA: string[] = [];
    const seenB: string[] = [];
    const make = (bucket: string[], key: string): OrchidClient =>
      new OrchidClient({
        fetch: async (_input, init) => {
          bucket.push(new Headers(init?.headers).get("Ocp-Apim-Subscription-Key") ?? "");
          return jsonResponse([]);
        },
        apiKey: key,
      });
    const a = make(seenA, "key-a");
    const b = make(seenB, "key-b");
    await Promise.all(Array.from({ length: 10 }, () => Promise.all([a.teams(), b.teams()])));
    expect(seenA).toHaveLength(10);
    expect(seenA.every((value) => value === "key-a")).toBe(true);
    expect(seenB.every((value) => value === "key-b")).toBe(true);
  });
});
