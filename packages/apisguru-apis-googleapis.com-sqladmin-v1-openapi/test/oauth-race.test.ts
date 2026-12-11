import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

/** Resolve after `ms` so the refresh definitely crosses a macrotask boundary. */
function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

interface ProviderState {
  refreshes: number;
}

/** A token provider that only resolves after `ms`, counting every call. */
function slowProvider(state: ProviderState, ms: number, token = "fresh-token"): () => Promise<string> {
  return async () => {
    state.refreshes += 1;
    await wait(ms);
    return token;
  };
}

/** A fetch that records the Authorization header of every request. */
function recordingFetch(authorizations: (string | null)[]): FetchLike {
  return async (_input, init) => {
    authorizations.push(new Headers(init?.headers).get("Authorization"));
    return Response.json({ ok: true });
  };
}

describe("oauth refresh race: single-flight", () => {
  test("20 concurrent calls trigger exactly one refresh", async () => {
    const state: ProviderState = { refreshes: 0 };
    const authorizations: (string | null)[] = [];
    const client = new OrchidClient({
      fetch: recordingFetch(authorizations),
      accessTokenProvider: slowProvider(state, 5),
    });
    const pending = Array.from({ length: 20 }, () => client.listFlags());
    await Promise.all(pending);
    expect(state.refreshes).toBe(1);
    expect(authorizations).toHaveLength(20);
    expect(authorizations.every((value) => value === "Bearer fresh-token")).toBe(true);
  });

  test("a burst after the first refresh settles triggers a new refresh", async () => {
    const state: ProviderState = { refreshes: 0 };
    const authorizations: (string | null)[] = [];
    const client = new OrchidClient({
      fetch: recordingFetch(authorizations),
      accessTokenProvider: slowProvider(state, 2),
    });
    await Promise.all([client.listFlags(), client.listFlags()]);
    expect(state.refreshes).toBe(1);
    await Promise.all([client.listFlags(), client.listFlags()]);
    expect(state.refreshes).toBe(2);
  });

  test("a rejected refresh is not cached: the next call retries it", async () => {
    let attempts = 0;
    const authorizations: (string | null)[] = [];
    const client = new OrchidClient({
      fetch: recordingFetch(authorizations),
      maxRetries: 0,
      accessTokenProvider: async () => {
        attempts += 1;
        await wait(2);
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "second-token";
      },
    });
    const first = await client.listFlags().catch((err: unknown) => err);
    expect(first instanceof Error).toBe(true);
    await client.listFlags();
    expect(attempts).toBe(2);
    expect(authorizations[authorizations.length - 1]).toBe("Bearer second-token");
  });

  test("concurrent callers all observe the same rejection", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      fetch: recordingFetch([]),
      maxRetries: 0,
      accessTokenProvider: async () => {
        attempts += 1;
        await wait(2);
        throw new Error("provider exploded");
      },
    });
    const results = await Promise.allSettled([client.listFlags(), client.listFlags(), client.listFlags()]);
    expect(attempts).toBe(1);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
  });

  test("a retried 503 request never refreshes two tokens at once", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    let calls = 0;
    const authorizations: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      calls += 1;
      authorizations.push(new Headers(init?.headers).get("Authorization"));
      if (calls === 1) {
        return Response.json({ error: "unavailable" }, { status: 503 });
      }
      return Response.json({ ok: true });
    };
    const client = new OrchidClient({
      fetch: fetchImpl,
      accessTokenProvider: async () => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await wait(2);
        inFlight -= 1;
        return "fresh-token";
      },
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getInstance({ project: "p", instance: "i" })).resolves.toEqual({ ok: true });
    expect(calls).toBe(2);
    expect(maxInFlight).toBe(1);
    expect(authorizations).toEqual(["Bearer fresh-token", "Bearer fresh-token"]);
  });

  test("the refreshed token never appears in an error message", async () => {
    const secret = "ya29.refreshed-secret-value";
    const client = new OrchidClient({
      fetch: async () => {
        throw new Error(`upstream rejected Bearer ${secret}`);
      },
      accessTokenProvider: async () => secret,
      maxRetries: 0,
    });
    const error = await client.listFlags().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : String(error);
    expect(message).not.toContain(secret);
    expect(message).toContain("[REDACTED]");
  });

  test("a static access token is used without invoking any provider", async () => {
    const authorizations: (string | null)[] = [];
    const client = new OrchidClient({
      fetch: recordingFetch(authorizations),
      accessToken: "static-token",
      accessTokenProvider: async () => "unused-token",
    });
    await Promise.all([client.listFlags(), client.listFlags(), client.listFlags()]);
    expect(authorizations.every((value) => value === "Bearer unused-token")).toBe(true);
  });

  test("refreshes are serialised: no two provider calls overlap", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const client = new OrchidClient({
      fetch: recordingFetch([]),
      accessTokenProvider: async () => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await wait(3);
        inFlight -= 1;
        return "token";
      },
    });
    await Promise.all([client.listFlags(), client.listFlags(), client.listFlags()]);
    await Promise.all([client.listFlags(), client.listFlags()]);
    expect(maxInFlight).toBe(1);
  });
});

describe("oauth refresh race: token handoff", () => {
  test("the provider token replaces a stale static token", async () => {
    const authorizations: (string | null)[] = [];
    const client = new OrchidClient({
      fetch: recordingFetch(authorizations),
      accessToken: "stale-token",
      accessTokenProvider: async () => "provider-token",
    });
    await client.listFlags();
    expect(authorizations[0]).toBe("Bearer provider-token");
  });

  test("no Authorization header is sent without a token", async () => {
    const authorizations: (string | null)[] = [];
    const client = new OrchidClient({ fetch: recordingFetch(authorizations) });
    await client.listFlags();
    expect(authorizations[0]).toBeNull();
  });

  test("a CRLF-bearing refreshed token is rejected before the request", async () => {
    let calls = 0;
    const client = new OrchidClient({
      fetch: async () => {
        calls += 1;
        return Response.json({});
      },
      accessTokenProvider: async () => "token\r\nX-Injected: 1",
    });
    await expect(client.listFlags()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toBe(0);
  });
});
