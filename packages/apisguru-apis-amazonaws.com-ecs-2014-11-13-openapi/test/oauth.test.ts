import { describe, expect, test } from "bun:test";
import { SingleFlightTokenProvider } from "../src/auth";
import { EcsClient, type FetchLike } from "../src/client";

const clusterArn = "arn:aws:ecs:us-east-1:123456789012:cluster/default";

interface Seen {
  token: string | null;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

/** A refresh exchange that resolves after `ticks` macrotasks. */
function slowRefresh(value: string, ticks = 3): () => Promise<string> {
  return async () => {
    for (let i = 0; i < ticks; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    return value;
  };
}

describe("SingleFlightTokenProvider", () => {
  test("serves an initial token without refreshing", async () => {
    let calls = 0;
    const provider = new SingleFlightTokenProvider({
      initial: "seed",
      refresh: async () => {
        calls += 1;
        return "fresh";
      },
    });
    await expect(provider.getToken()).resolves.toBe("seed");
    expect(calls).toBe(0);
    expect(provider.peek()).toBe("seed");
    expect(provider.refreshCount).toBe(0);
  });

  test("collapses a concurrent stampede into exactly one refresh", async () => {
    let calls = 0;
    const provider = new SingleFlightTokenProvider({
      refresh: async () => {
        calls += 1;
        return slowRefresh("t1")();
      },
    });
    const results = await Promise.all(
      Array.from({ length: 25 }, () => provider.getToken())
    );
    expect(new Set(results)).toEqual(new Set(["t1"]));
    expect(calls).toBe(1);
    expect(provider.refreshCount).toBe(1);
  });

  test("does not cache a failed refresh and retries on the next call", async () => {
    let attempt = 0;
    const provider = new SingleFlightTokenProvider({
      refresh: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("identity endpoint unavailable");
        }
        return "t2";
      },
    });
    await expect(provider.getToken()).rejects.toThrow("identity endpoint unavailable");
    await expect(provider.getToken()).resolves.toBe("t2");
    await expect(provider.getToken()).resolves.toBe("t2");
    expect(attempt).toBe(2);
  });

  test("invalidate forces the next caller to refresh", async () => {
    let calls = 0;
    const provider = new SingleFlightTokenProvider({
      refresh: async () => {
        calls += 1;
        return `t${calls}`;
      },
    });
    await expect(provider.getToken()).resolves.toBe("t1");
    provider.invalidate();
    expect(provider.peek()).toBeNull();
    await expect(provider.getToken()).resolves.toBe("t2");
  });

  test("withToken retries once with a fresh token after an auth failure", async () => {
    let token = "stale";
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider({
      initial: "stale",
      refresh: async () => {
        refreshes += 1;
        token = "fresh";
        return token;
      },
    });
    const attempts: string[] = [];
    const value = await provider.withToken(async (sent) => {
      attempts.push(sent);
      if (sent === "stale") {
        throw new Error("401 expired");
      }
      return "ok";
    });
    expect(value).toBe("ok");
    expect(attempts).toEqual(["stale", "fresh"]);
    expect(refreshes).toBe(1);
  });

  test("withToken does not refresh for a non-auth failure", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider({
      initial: "t0",
      refresh: async () => {
        refreshes += 1;
        return "t1";
      },
    });
    await expect(
      provider.withToken(
        async () => {
          throw new Error("validation failed");
        },
        (error) => error instanceof Error && error.message.includes("expired")
      )
    ).rejects.toThrow("validation failed");
    expect(refreshes).toBe(0);
  });

  test("concurrent auth failures share a single refresh exchange", async () => {
    let refreshes = 0;
    const provider = new SingleFlightTokenProvider({
      initial: "old",
      refresh: async () => {
        refreshes += 1;
        return slowRefresh("new", 2)();
      },
    });
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        provider.withToken(async (sent) => {
          if (sent === "old") {
            throw new Error("expired");
          }
          return sent;
        })
      )
    );
    expect(new Set(results)).toEqual(new Set(["new"]));
    expect(refreshes).toBe(1);
  });
});

describe("EcsClient session token handling", () => {
  test("sends the refreshed token header on every request", async () => {
    const seen: Seen[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push({ token: new Headers(init?.headers).get("X-Amz-Security-Token") });
      return json({ clusterArns: [clusterArn] });
    };
    const client = new EcsClient({
      fetch: fetchImpl,
      refreshToken: { initial: "session-1", refresh: async () => "session-2" },
    });
    await client.listClusters();
    await client.listClusters();
    expect(seen).toEqual([{ token: "session-1" }, { token: "session-1" }]);
    expect(client.tokens?.peek()).toBe("session-1");
  });

  test("a 403 invalidates the token so the next call refreshes", async () => {
    let current = "s0";
    let refreshes = 0;
    const tokens: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const sent = new Headers(init?.headers).get("X-Amz-Security-Token");
      tokens.push(sent ?? "");
      if (sent !== current) {
        return json({ message: "stale" }, 403);
      }
      if (sent === "s0") {
        current = "s1";
        refreshes += 1;
        return json({ message: "expired" }, 403);
      }
      return json({ clusterArns: [] });
    };
    const client = new EcsClient({
      fetch: fetchImpl,
      maxRetries: 0,
      baseDelayMs: 1,
      refreshToken: {
        initial: "s0",
        refresh: async () => {
          refreshes += 1;
          return "s1";
        },
      },
    });
    await expect(client.listClusters()).rejects.toThrow("HTTP 403");
    expect(client.tokens?.peek()).toBeNull();
    await expect(client.listClusters()).resolves.toEqual({ clusterArns: [] });
    expect(tokens).toEqual(["s0", "s1"]);
    expect(refreshes).toBe(2);
  });

  test("omits the token header when no provider is configured", async () => {
    let header: string | null = "unset";
    const fetchImpl: FetchLike = async (_input, init) => {
      header = new Headers(init?.headers).get("X-Amz-Security-Token");
      return json({});
    };
    await new EcsClient({ fetch: fetchImpl }).listClusters();
    expect(header).toBeNull();
    expect(new EcsClient().tokens).toBeNull();
  });
});
