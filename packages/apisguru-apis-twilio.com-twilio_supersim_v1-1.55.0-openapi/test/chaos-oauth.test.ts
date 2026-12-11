import { describe, expect, test } from "bun:test";
import { SupersimClient, TokenStore, type AuthCredentials, type FetchLike } from "../src/client";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

interface Sent {
  readonly authorization: string | null;
  readonly path: string;
}

function recordingFetch(
  handler: (sent: Sent, call: number) => Response = () => json({ sims: [] })
): { fetch: FetchLike; sent: Sent[] } {
  const sent: Sent[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const entry: Sent = {
      authorization: new Headers(init?.headers).get("authorization"),
      path: new URL(input instanceof Request ? input.url : String(input)).pathname,
    };
    sent.push(entry);
    return handler(entry, sent.length);
  };
  return { fetch: fetchImpl, sent };
}

/** Credential provider that counts calls and resolves after a short delay. */
function countingProvider(delayMs = 5): {
  provider: () => Promise<AuthCredentials>;
  calls: () => number;
} {
  let calls = 0;
  return {
    calls: () => calls,
    provider: async () => {
      calls += 1;
      const issued = calls;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return { accountSid: "AC1", authToken: `token-${issued}` };
    },
  };
}

function headerFor(token: string): string {
  return `Basic ${btoa(`AC1:${token}`)}`;
}

describe("oauth: single-flight refresh", () => {
  test("ten concurrent requests share exactly one provider call", async () => {
    const { provider, calls } = countingProvider();
    const { fetch, sent } = recordingFetch();
    const client = new SupersimClient({ fetch, authProvider: provider });
    await Promise.all(Array.from({ length: 10 }, () => client.listSim()));
    expect(calls()).toBe(1);
    expect(sent).toHaveLength(10);
    expect(new Set(sent.map((entry) => entry.authorization))).toEqual(new Set([headerFor("token-1")]));
  });

  test("a settled credential is reused with no further provider calls", async () => {
    const { provider, calls } = countingProvider();
    const client = new SupersimClient({ fetch: recordingFetch().fetch, authProvider: provider });
    await client.listSim();
    await client.listSim();
    await client.listFleet();
    expect(calls()).toBe(1);
  });

  test("a rejected provider call clears the in-flight slot so the next request retries", async () => {
    let calls = 0;
    const provider = async (): Promise<AuthCredentials> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 1));
      if (calls === 1) {
        throw new Error("token endpoint unavailable");
      }
      return { accountSid: "AC1", authToken: "token-2" };
    };
    const { fetch } = recordingFetch();
    const client = new SupersimClient({ fetch, authProvider: provider, maxRetries: 0 });
    await expect(client.listSim()).rejects.toThrow("token endpoint unavailable");
    await expect(client.listSim()).resolves.toEqual({ sims: [] });
    expect(calls).toBe(2);
  });

  test("a 401 invalidates the cache and the next request refreshes once more", async () => {
    const { provider, calls } = countingProvider(1);
    const { fetch, sent } = recordingFetch((_entry, call) =>
      call === 1 ? json({ message: "expired" }, 401) : json({ sims: [] })
    );
    const client = new SupersimClient({ fetch, authProvider: provider, maxRetries: 0 });
    await client.listSim().catch(() => undefined);
    await client.listSim();
    expect(calls()).toBe(2);
    expect(sent[0]?.authorization).toBe(headerFor("token-1"));
    expect(sent[1]?.authorization).toBe(headerFor("token-2"));
  });

  test("concurrent 401s collapse into a single follow-up refresh", async () => {
    const { provider, calls } = countingProvider(1);
    let expired = true;
    const { fetch } = recordingFetch(() => {
      if (expired) {
        expired = false;
        return json({ message: "expired" }, 401);
      }
      return json({ sims: [] });
    });
    const client = new SupersimClient({ fetch, authProvider: provider, maxRetries: 0 });
    const results = await Promise.allSettled([
      client.listSim(),
      client.listSim(),
      client.listSim(),
    ]);
    expect(results.filter((entry) => entry.status === "rejected")).toHaveLength(1);
    expect(calls()).toBeLessThanOrEqual(2);
  });

  test("TokenStore exposes the cached credential and invalidate forces a refresh", async () => {
    const { provider, calls } = countingProvider(0);
    const store = new TokenStore(provider);
    const first = await store.get();
    expect(store.cached?.authToken).toBe(first.authToken);
    expect((await store.get()).authToken).toBe(first.authToken);
    expect(calls()).toBe(1);
    store.invalidate();
    expect(store.cached).toBeNull();
    expect((await store.get()).authToken).toBe("token-2");
    expect(calls()).toBe(2);
  });

  test("a refresh that resolves after invalidation does not repopulate the cache", async () => {
    let release: (value: AuthCredentials) => void = () => undefined;
    const slow = new Promise<AuthCredentials>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const store = new TokenStore(async () => {
      calls += 1;
      return calls === 1 ? slow : { accountSid: "AC1", authToken: "fresh" };
    });
    const stale = store.get();
    store.invalidate();
    release({ accountSid: "AC1", authToken: "stale" });
    expect((await stale).authToken).toBe("stale");
    expect(store.cached).toBeNull();
    expect((await store.get()).authToken).toBe("fresh");
  });

  test("provider credentials never leak into error messages", async () => {
    const secret = "provider-secret-token";
    const { fetch } = recordingFetch(() => json({ message: `bad ${secret}` }, 403));
    const client = new SupersimClient({
      fetch,
      authProvider: async () => ({ accountSid: "AC1", authToken: secret }),
      maxRetries: 0,
    });
    const error = await client.listSim().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(secret)).toBe(false);
    }
  });
});
