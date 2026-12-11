import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

interface RecordedCall {
  readonly url: string;
  readonly authorization: string | null;
}

function mockFetch(): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      authorization: new Headers(init?.headers).get("Authorization"),
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let settle: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    settle = resolve;
  });
  return { promise, resolve: settle };
}

describe("chaos: OAuth refresh races", () => {
  test("a burst of concurrent calls performs exactly one refresh", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "token-a";
    };
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, accessTokenProvider: provider });
    await Promise.all(Array.from({ length: 12 }, () => client.androidenterpriseEnterprisesList()));
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(12);
    expect(calls.every((call) => call.authorization === "Bearer token-a")).toBe(true);
  });

  test("the refresh single-flight spans different endpoints", async () => {
    let refreshes = 0;
    const gate = deferred<string>();
    const provider = async (): Promise<string> => {
      refreshes += 1;
      return gate.promise;
    };
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, accessTokenProvider: provider });
    const pending = [
      client.androidenterpriseEnterprisesList(),
      client.androidenterpriseProductsList("ent-1"),
      client.androidenterpriseUsersGet("ent-1", "user-1"),
    ];
    expect(refreshes).toBe(1);
    gate.resolve("token-b");
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(calls.every((call) => call.authorization === "Bearer token-b")).toBe(true);
  });

  test("a successful token is cached for later calls", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, accessTokenProvider: provider });
    await client.androidenterpriseEnterprisesList();
    await client.androidenterpriseEnterprisesList();
    await client.androidenterpriseEnterprisesList();
    expect(refreshes).toBe(1);
    expect(calls.every((call) => call.authorization === "Bearer token-1")).toBe(true);
  });

  test("concurrent callers all observe the same refresh failure", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      throw new Error("refresh denied");
    };
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, accessTokenProvider: provider, maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => client.androidenterpriseEnterprisesList().catch((err: unknown) => err))
    );
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(0);
    for (const result of results) {
      expect(result instanceof Error).toBe(true);
      if (result instanceof Error) {
        expect(result.message).toBe("refresh denied");
      }
    }
  });

  test("a failed refresh does not poison the next request", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh denied");
      }
      return "token-recovered";
    };
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, accessTokenProvider: provider, maxRetries: 0 });
    await expect(client.androidenterpriseEnterprisesList()).rejects.toThrow("refresh denied");
    await expect(client.androidenterpriseEnterprisesList()).resolves.toEqual({ ok: true });
    expect(attempts).toBe(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.authorization).toBe("Bearer token-recovered");
  });

  test("a request started after a refresh finished reuses the cached token", async () => {
    let refreshes = 0;
    const gate = deferred<string>();
    const provider = async (): Promise<string> => {
      refreshes += 1;
      return gate.promise;
    };
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, accessTokenProvider: provider });
    const first = client.androidenterpriseEnterprisesList();
    gate.resolve("token-c");
    await first;
    await client.androidenterpriseEnterprisesList();
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("the refreshed token is reused on retried attempts", async () => {
    let refreshes = 0;
    let serverCalls = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      return "token-retry";
    };
    const seen: Array<string | null> = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      serverCalls += 1;
      seen.push(new Headers(init?.headers).get("Authorization"));
      const status = serverCalls === 1 ? 503 : 200;
      return new Response(JSON.stringify({ ok: status === 200 }), {
        status,
        headers: { "Content-Type": "application/json" },
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessTokenProvider: provider, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.androidenterpriseEnterprisesList()).resolves.toEqual({ ok: true });
    expect(refreshes).toBe(1);
    expect(seen).toEqual(["Bearer token-retry", "Bearer token-retry"]);
  });

  test("a provider resolving before any interleaving still refreshes once per client", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      return "token-d";
    };
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, accessTokenProvider: provider });
    await client.androidenterpriseEnterprisesList();
    await Promise.all([
      client.androidenterpriseEnterprisesList(),
      client.androidenterpriseEnterprisesList(),
      client.androidenterpriseEnterprisesList(),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
  });

  test("a static access token is used when no provider is configured", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, accessToken: "static-token" });
    await client.androidenterpriseEnterprisesList();
    expect(calls[0]?.authorization).toBe("Bearer static-token");
  });
});
