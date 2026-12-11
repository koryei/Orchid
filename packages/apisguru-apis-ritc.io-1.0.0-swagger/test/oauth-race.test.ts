import { beforeEach, describe, expect, test } from "bun:test";
import { RitcClient, type FetchLike } from "../src/client";
import { SingleFlight } from "../src/security";

interface Attempt {
  readonly authorization: string | null;
  readonly path: string;
}

/**
 * In-memory OAuth-ish upstream: every request carrying a valid token succeeds,
 * anything else answers 401 so the client is forced into its refresh path.
 */
function tokenServer(validTokens: readonly string[]): {
  fetch: FetchLike;
  attempts: Attempt[];
  refreshCalls: () => number;
  useRefresh: (fn: () => Promise<string>) => void;
} {
  const valid = new Set(validTokens);
  const attempts: Attempt[] = [];
  let refreshCalls = 0;
  let refresh: () => Promise<string> = async () => "unused";
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const authorization = new Headers(init?.headers).get("Authorization");
    attempts.push({ authorization, path: url.pathname });
    if (authorization !== null && valid.has(authorization)) {
      return new Response(JSON.stringify([{ id: url.pathname }]), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ message: "token expired" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  };
  return {
    fetch: fetchImpl,
    attempts,
    refreshCalls: () => refreshCalls,
    useRefresh: (fn) => {
      refresh = async () => {
        refreshCalls += 1;
        return fn();
      };
    },
  };
}

describe("OAuth refresh single-flight", () => {
  test("a burst of concurrent 401s triggers exactly one refresh", async () => {
    const upstream = tokenServer(["fresh-token"]);
    upstream.useRefresh(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token";
    });
    const client = new RitcClient({
      fetch: upstream.fetch,
      apiKey: "stale-token",
      baseDelayMs: 1,
      refreshAuth: async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      },
    });
    const results = await Promise.all([
      client.listChannels(),
      client.listChannels(),
      client.listChannels(),
      client.listChannels(),
      client.listChannels(),
      client.listChannels(),
    ]);
    expect(results).toHaveLength(6);
    expect(upstream.attempts.filter((attempt) => attempt.authorization === "stale-token")).toHaveLength(6);
    expect(upstream.attempts.filter((attempt) => attempt.authorization === "fresh-token")).toHaveLength(6);
  });

  test("the refreshed token is reused by later calls", async () => {
    const upstream = tokenServer(["fresh-token"]);
    let refreshes = 0;
    const client = new RitcClient({
      fetch: upstream.fetch,
      apiKey: "stale-token",
      baseDelayMs: 1,
      refreshAuth: async () => {
        refreshes += 1;
        return "fresh-token";
      },
    });
    await client.listChannels();
    await client.listChannels();
    await client.listChannels();
    expect(refreshes).toBe(1);
  });

  test("a failed refresh is retried by the next call", async () => {
    const upstream = tokenServer(["fresh-token"]);
    let attempts = 0;
    const client = new RitcClient({
      fetch: upstream.fetch,
      apiKey: "stale-token",
      baseDelayMs: 1,
      refreshAuth: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh endpoint down");
        }
        return "fresh-token";
      },
    });
    await expect(client.listApps()).rejects.toThrow("refresh endpoint down");
    await expect(client.listApps()).resolves.toEqual([{ id: "/apps" }]);
    expect(attempts).toBe(2);
    expect(upstream.attempts[upstream.attempts.length - 1]?.authorization).toBe("fresh-token");
  });

  test("a refresh returning a CRLF-laden token is rejected", async () => {
    const upstream = tokenServer(["fresh-token"]);
    const client = new RitcClient({
      fetch: upstream.fetch,
      apiKey: "stale-token",
      baseDelayMs: 1,
      refreshAuth: async () => "fresh-token\r\nX-Injected: 1",
    });
    await expect(client.listApps()).rejects.toThrow("CRLF");
    expect(upstream.attempts).toHaveLength(1);
  });

  test("a refresh throwing a secret-bearing message is redacted", async () => {
    const upstream = tokenServer(["fresh-token"]);
    const secret = "super-secret-refresh-value";
    const client = new RitcClient({
      fetch: upstream.fetch,
      apiKey: "stale-token",
      baseDelayMs: 1,
      refreshAuth: async () => {
        throw new Error(`refresh failed for ${secret}`);
      },
    });
    const error = await client.listApps().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
    }
  });

  test("without a refresher a 401 is surfaced directly", async () => {
    const upstream = tokenServer([]);
    const client = new RitcClient({ fetch: upstream.fetch, apiKey: "stale-token", baseDelayMs: 1 });
    await expect(client.listChannels()).rejects.toThrow("HTTP 401");
    expect(upstream.attempts).toHaveLength(1);
  });

  test("only one 401-triggered refresh happens per request", async () => {
    const upstream = tokenServer([]);
    let refreshes = 0;
    const client = new RitcClient({
      fetch: upstream.fetch,
      apiKey: "stale-token",
      baseDelayMs: 1,
      refreshAuth: async () => {
        refreshes += 1;
        return "still-invalid";
      },
    });
    await expect(client.listChannels()).rejects.toThrow("HTTP 401");
    expect(refreshes).toBe(1);
    expect(upstream.attempts).toHaveLength(2);
  });
});

describe("SingleFlight", () => {
  test("shares one in-flight operation and re-runs afterwards", async () => {
    const flight = new SingleFlight<number>();
    let executions = 0;
    const task = async (): Promise<number> => {
      executions += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return executions;
    };
    const results = await Promise.all([flight.run(task), flight.run(task), flight.run(task)]);
    expect(executions).toBe(1);
    expect(results).toEqual([1, 1, 1]);
    await flight.run(task);
    expect(executions).toBe(2);
  });

  test("a rejected flight is cleared so the next run retries", async () => {
    const flight = new SingleFlight<string>();
    let calls = 0;
    await expect(
      flight.run(async () => {
        calls += 1;
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");
    await expect(
      flight.run(async () => {
        calls += 1;
        return "recovered";
      })
    ).resolves.toBe("recovered");
    expect(calls).toBe(2);
  });

  test("a rejected flight is shared by every concurrent waiter", async () => {
    const flight = new SingleFlight<string>();
    let calls = 0;
    const failing = async (): Promise<string> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      throw new Error("shared failure");
    };
    const settled = await Promise.allSettled([flight.run(failing), flight.run(failing), flight.run(failing)]);
    expect(calls).toBe(1);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
  });
});
