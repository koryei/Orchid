import { describe, expect, test } from "bun:test";
import { BatchClient, type CredentialRefresh, type FetchLike } from "../src/client";

/**
 * OAuth-style credential refresh races.
 *
 * The refresh callback is deliberately slow and counted, so a double rotation
 * (two refreshes for one expiry) fails the test instead of hiding in timing.
 */

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

interface AuthRecord {
  authorization: string | null;
}

function recordingFetch(handler: (call: number, auth: string | null) => Response): { fetch: FetchLike; calls: AuthRecord[] } {
  const calls: AuthRecord[] = [];
  const fetchImpl: FetchLike = async (_input, init) => {
    const headers = new Headers(init?.headers);
    calls.push({ authorization: headers.get("Authorization") });
    return handler(calls.length, headers.get("Authorization"));
  };
  return { fetch: fetchImpl, calls };
}

function slowRefresher(delayMs: number, ttlMs = 60_000): { refresh: () => Promise<CredentialRefresh>; count: () => number } {
  let count = 0;
  return {
    refresh: async () => {
      count += 1;
      const issued = count;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return { credential: `token-${issued}`, expiresAt: Date.now() + ttlMs };
    },
    count: () => count,
  };
}

describe("chaos: single-flight OAuth refresh", () => {
  test("50 concurrent callers share exactly one refresh", async () => {
    const refresher = slowRefresher(10);
    const { fetch, calls } = recordingFetch(() => json({ value: [] }));
    const client = new BatchClient({
      fetch,
      baseUrl: "https://acct.test",
      credential: "expired",
      credentialTtlMs: 0,
      refreshCredential: refresher.refresh,
    });
    await Promise.all(Array.from({ length: 50 }, () => client.poolList()));
    expect(refresher.count()).toBe(1);
    expect(calls).toHaveLength(50);
    expect(calls.every((call) => call.authorization === "token-1")).toBe(true);
  });

  test("a rejected refresh does not poison later refreshes", async () => {
    let attempts = 0;
    const { fetch } = recordingFetch(() => json({ value: [] }));
    const client = new BatchClient({
      fetch,
      baseUrl: "https://acct.test",
      credential: "expired",
      credentialTtlMs: 0,
      maxRetries: 0,
      refreshCredential: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("identity provider unavailable");
        }
        return { credential: "token-ok", expiresAt: Date.now() + 60_000 };
      },
    });
    await expect(client.poolList()).rejects.toThrow("identity provider unavailable");
    const response = await client.poolList();
    expect(response.status).toBe(200);
    expect(attempts).toBe(2);
  });

  test("an expiring token is refreshed again after its lifetime", async () => {
    const refresher = slowRefresher(1, 1);
    const { fetch, calls } = recordingFetch(() => json({ value: [] }));
    const client = new BatchClient({
      fetch,
      baseUrl: "https://acct.test",
      credential: "expired",
      credentialTtlMs: 1,
      refreshCredential: refresher.refresh,
    });
    await client.poolList();
    expect(calls[0]?.authorization).toBe("token-1");
    await new Promise((resolve) => setTimeout(resolve, 15));
    await client.poolList();
    expect(refresher.count()).toBe(2);
    expect(calls[1]?.authorization).toBe("token-2");
  });

  test("a 401 refreshes once and the retry uses the rotated token", async () => {
    let refreshes = 0;
    const { fetch, calls } = recordingFetch((call) => (call <= 1 ? json({ code: "TokenExpired" }, 401) : json({ value: [] })));
    const client = new BatchClient({
      fetch,
      baseUrl: "https://acct.test",
      maxRetries: 3,
      baseDelayMs: 1,
      refreshCredential: () => {
        refreshes += 1;
        return { credential: `token-${refreshes}`, expiresAt: Date.now() + 60_000 };
      },
    });
    await client.poolList();
    expect(refreshes).toBe(2);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.authorization).toBe("token-2");
  });

  test("a 401 without a refresher is surfaced, not retried forever", async () => {
    const { fetch, calls } = recordingFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test", maxRetries: 2, baseDelayMs: 1 });
    await expect(client.poolList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("concurrent 401s collapse into single-flight rotations, never a storm", async () => {
    let refreshes = 0;
    const { fetch } = recordingFetch(() => json({ code: "TokenExpired" }, 401));
    const client = new BatchClient({
      fetch,
      baseUrl: "https://acct.test",
      maxRetries: 0,
      refreshCredential: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { credential: `token-${refreshes}`, expiresAt: Date.now() + 60_000 };
      },
    });
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => client.poolList()));
    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(refreshes).toBeLessThanOrEqual(2);
    const credential = await client.credentialValue();
    expect(credential).toBe(`token-${refreshes}`);
  });

  test("credentialValue(true) forces a rotation and then serves it", async () => {
    const refresher = slowRefresher(1);
    const client = new BatchClient({ credential: "seed", refreshCredential: refresher.refresh, credentialTtlMs: 60_000 });
    expect(await client.credentialValue()).toBe("token-1");
    expect(await client.credentialValue()).toBe("token-1");
    expect(await client.credentialValue(true)).toBe("token-2");
    expect(refresher.count()).toBe(2);
  });
});
