import { describe, expect, test } from "bun:test";
import { createTokenRefresher, SingleFlightTokenCache, UnsafeInputError } from "@factory/core";
import { CodeBuildApiError, CodeBuildClient } from "../src/client";
import { startChaosServer } from "./chaos-server";

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("oauth refresh race: single-flight coalescing", () => {
  test("ten concurrent callers share one refresh", async () => {
    let calls = 0;
    const gate = deferred();
    const refresher = createTokenRefresher(async () => {
      calls += 1;
      await gate.promise;
      return "token-a";
    });

    const pending = Array.from({ length: 10 }, () => refresher.get());
    gate.resolve();
    const tokens = await Promise.all(pending);

    expect(calls).toBe(1);
    expect(refresher.refreshCount()).toBe(1);
    expect(tokens.every((token) => token === "token-a")).toBe(true);
  });

  test("a cached token is reused without refreshing", async () => {
    let calls = 0;
    const refresher = createTokenRefresher(async () => {
      calls += 1;
      return "cached";
    });
    expect(await refresher.get()).toBe("cached");
    expect(await refresher.get()).toBe("cached");
    expect(calls).toBe(1);
  });

  test("invalidate forces exactly one new refresh", async () => {
    let calls = 0;
    const refresher = createTokenRefresher(async () => {
      calls += 1;
      return `token-${calls}`;
    });
    await refresher.get();
    refresher.invalidate();
    const results = await Promise.all([refresher.get(), refresher.get(), refresher.get()]);
    expect(calls).toBe(2);
    expect(new Set(results)).toEqual(new Set(["token-2"]));
  });

  test("a failed refresh clears the pending attempt so the next call retries", async () => {
    let calls = 0;
    const refresher = createTokenRefresher(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error("provider down");
      }
      return "recovered";
    });
    await expect(refresher.get()).rejects.toThrow("Token refresh failed");
    expect(await refresher.get()).toBe("recovered");
    expect(refresher.refreshCount()).toBe(2);
  });

  test("concurrent callers all observe the same failure", async () => {
    const refresher = createTokenRefresher(async () => {
      throw new Error("nope");
    });
    const results = await Promise.allSettled([refresher.get(), refresher.get(), refresher.get()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(refresher.refreshCount()).toBe(1);
  });

  test("a failed refresh never exposes the provider message", async () => {
    const refresher = createTokenRefresher(async () => {
      throw new Error("secret-refresh-value-abcdef");
    });
    let message = "";
    try {
      await refresher.get();
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toBe("Token refresh failed");
    expect(message).not.toContain("secret-refresh-value");
  });
});

describe("oauth refresh race: expiring token cache", () => {
  test("concurrent gets share one refresh promise", async () => {
    let calls = 0;
    const cache = new SingleFlightTokenCache();
    const refresh = async (): Promise<{ token: string; expiresInSec: number }> => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { token: "shared", expiresInSec: 3600 };
    };
    const tokens = await Promise.all([cache.get(refresh), cache.get(refresh), cache.get(refresh)]);
    expect(calls).toBe(1);
    expect(tokens).toEqual(["shared", "shared", "shared"]);
  });

  test("a near-expiry token is refreshed instead of reused", async () => {
    let calls = 0;
    const cache = new SingleFlightTokenCache();
    const refresh = async (): Promise<{ token: string; expiresInSec: number }> => {
      calls += 1;
      return { token: `t${calls}`, expiresInSec: 1 };
    };
    expect(await cache.get(refresh)).toBe("t1");
    expect(await cache.get(refresh)).toBe("t2");
    expect(calls).toBe(2);
  });

  test("force refresh bypasses the cached token", async () => {
    let calls = 0;
    const cache = new SingleFlightTokenCache();
    const refresh = async (): Promise<{ token: string; expiresInSec: number }> => {
      calls += 1;
      return { token: `t${calls}`, expiresInSec: 3600 };
    };
    await cache.get(refresh);
    await cache.get(refresh, true);
    expect(calls).toBe(2);
  });

  test("clear drops the cached token", async () => {
    let calls = 0;
    const cache = new SingleFlightTokenCache();
    const refresh = async (): Promise<{ token: string; expiresInSec: number }> => {
      calls += 1;
      return { token: `t${calls}`, expiresInSec: 3600 };
    };
    await cache.get(refresh);
    cache.clear();
    expect(await cache.get(refresh)).toBe("t2");
  });
});

describe("oauth refresh race: SDK retry under refresh", () => {
  test("a 401 after a refresh is retried with the new token", async () => {
    const server = startChaosServer();
    try {
      let token = "stale";
      const refresher = createTokenRefresher(async () => {
        token = "fresh";
        return token;
      });
      server.reset([
        { status: 401, body: JSON.stringify({ message: "expired" }) },
        { status: 200, body: JSON.stringify({ projects: ["demo"] }) },
      ]);
      const client = new CodeBuildClient({
        baseUrl: server.url(),
        maxRetries: 1,
        headers: { Authorization: `Bearer ${token}` },
      });
      await expect(client.listProjects()).rejects.toBeInstanceOf(CodeBuildApiError);
      await refresher.get();
      const res = await client.listProjects({}, { headers: { Authorization: `Bearer ${token}` } });
      expect(res.projects).toEqual(["demo"]);
      expect(server.seen()).toHaveLength(2);
    } finally {
      server.stop();
    }
  });

  test("an echoed refresh token is redacted from the error body", async () => {
    const server = startChaosServer();
    try {
      const secret = "refresh-token-value-123456";
      server.reset([
        {
          status: 400,
          body: JSON.stringify({ message: `invalid token ${secret}`, refreshToken: secret }),
        },
      ]);
      const client = new CodeBuildClient({ baseUrl: server.url() });
      let caught: unknown;
      try {
        await client.listProjects({}, { headers: { Authorization: `Bearer ${secret}` } });
      } catch (err) {
        caught = err;
      }
      const apiError = caught as CodeBuildApiError;
      expect(JSON.stringify(apiError.body)).not.toContain(secret);
      expect(apiError.message).not.toContain(secret);
    } finally {
      server.stop();
    }
  });

  test("a refresh helper rejects hostile nested input before any request", async () => {
    const server = startChaosServer();
    try {
      const { callTool } = await import("../src/mcp");
      const client = new CodeBuildClient({ baseUrl: server.url() });
      const payload = { ids: ["a"], meta: { constructor: { x: 1 } } } as unknown as Record<
        string,
        unknown
      >;
      await expect(callTool("BatchGetBuilds", payload, client)).rejects.toBeInstanceOf(
        UnsafeInputError
      );
      expect(server.seen()).toHaveLength(0);
    } finally {
      server.stop();
    }
  });
});
