import { describe, expect, test } from "bun:test";
import { MariaDBClient, createTokenRefresher, type FetchLike } from "../src/client";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";

interface Recorded {
  url: string;
  authorization: string | undefined;
}

function recordingFetch(
  handler: (url: URL, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      authorization: new Headers(init?.headers).get("Authorization") ?? undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function ok(body: unknown = { value: [] }): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("chaos: OAuth single-flight refresh", () => {
  test("createTokenRefresher shares one in-flight promise across callers", async () => {
    const gate = deferred();
    let calls = 0;
    const refresh = createTokenRefresher(async () => {
      calls += 1;
      await gate.promise;
      return `token-${calls}`;
    });
    const first = refresh();
    const second = refresh();
    const third = refresh();
    expect(first).toBe(second);
    expect(second).toBe(third);
    gate.resolve();
    expect(await first).toBe("token-1");
    expect(calls).toBe(1);
    await refresh();
    expect(calls).toBe(2);
  });

  test("a rejected refresh is not cached and the next caller retries", async () => {
    let calls = 0;
    const refresh = createTokenRefresher(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("idp unavailable");
      }
      return "recovered";
    });
    await expect(refresh()).rejects.toThrow("idp unavailable");
    await expect(refresh()).resolves.toBe("recovered");
    expect(calls).toBe(2);
  });

  test("eight concurrent SDK calls trigger exactly one refresh", async () => {
    const gate = deferred();
    let refreshes = 0;
    const { fetch, calls } = recordingFetch(() => ok());
    const client = new MariaDBClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        refreshes += 1;
        await gate.promise;
        return `oauth-${refreshes}`;
      },
    });
    const pending = Array.from({ length: 8 }, () => client.listServers(SUBSCRIPTION));
    gate.resolve();
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(8);
    for (const call of calls) {
      expect(call.authorization).toBe("Bearer oauth-1");
    }
  });

  test("a second wave refreshes again after the first flight settles", async () => {
    let refreshes = 0;
    const { fetch, calls } = recordingFetch(() => ok());
    const client = new MariaDBClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        refreshes += 1;
        return `oauth-${refreshes}`;
      },
    });
    await client.listOperations();
    await client.listOperations();
    expect(refreshes).toBe(2);
    expect(calls.map((call) => call.authorization)).toEqual(["Bearer oauth-1", "Bearer oauth-2"]);
  });

  test("concurrent calls during a retry storm still share one refresh", async () => {
    const gate = deferred();
    let refreshes = 0;
    const { fetch, calls } = recordingFetch((_url, call) =>
      call <= 2
        ? new Response(JSON.stringify({ message: "slow down" }), {
            status: 429,
            headers: { "Retry-After": "0", "Content-Type": "application/json" },
          })
        : ok()
    );
    const client = new MariaDBClient({
      fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      tokenProvider: async () => {
        refreshes += 1;
        await gate.promise;
        return "shared-token";
      },
    });
    const pending = [
      client.listOperations(),
      client.listServers(SUBSCRIPTION),
      client.listDatabases(SUBSCRIPTION, "rg", "srv"),
    ];
    gate.resolve();
    await Promise.all(pending);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.authorization).toBe("Bearer shared-token");
    }
  });

  test("refresh failures surface as a generic OAuth error without secrets", async () => {
    const { fetch, calls } = recordingFetch(() => ok());
    const client = new MariaDBClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => {
        throw new Error("client_secret=hunter2 rejected");
      },
    });
    const error = await client.listOperations().catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("OAuth token refresh failed");
      expect(error.message).not.toContain("hunter2");
    }
    expect(calls).toHaveLength(0);
  });

  test("a static token is reused and no refresh happens", async () => {
    const { fetch, calls } = recordingFetch(() => ok());
    const client = new MariaDBClient({ fetch, token: "static-token", maxRetries: 0 });
    await client.listOperations();
    await client.listOperations();
    expect(calls.map((call) => call.authorization)).toEqual([
      "Bearer static-token",
      "Bearer static-token",
    ]);
  });
});
