import { describe, expect, test } from "bun:test";
import { TokenRefresher, withAuth } from "../../src/auth";
import { ChimeIdentityClient, createClient, type FetchLike } from "../../src/client";
import { chaosFetch } from "./support";

const arn = "arn:aws:chime:us-east-1:123456789012:app-instance/abc";

function countingSource(values: readonly string[], delayMs = 5): {
  source: () => Promise<string>;
  calls: () => number;
} {
  let index = 0;
  return {
    source: async () => {
      const value = values[Math.min(index, values.length - 1)] ?? "token";
      index += 1;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return value;
    },
    calls: () => index,
  };
}

describe("OAuth refresh races", () => {
  test("concurrent refreshes collapse into a single-flight call", async () => {
    const counter = countingSource(["t1"]);
    const refresher = new TokenRefresher(counter.source);
    const results = await Promise.all(Array.from({ length: 8 }, () => refresher.refresh()));
    expect(new Set(results)).toEqual(new Set(["t1"]));
    expect(counter.calls()).toBe(1);
    expect(refresher.sourceCalls).toBe(1);
  });

  test("get() reuses the cached token after the first refresh", async () => {
    const counter = countingSource(["t1"]);
    const refresher = new TokenRefresher(counter.source);
    await refresher.get();
    await refresher.get();
    await refresher.get();
    expect(counter.calls()).toBe(1);
    expect(refresher.token).toBe("t1");
  });

  test("refreshIfStale returns the newer token without calling the source", async () => {
    const counter = countingSource(["t1", "t2"]);
    const refresher = new TokenRefresher(counter.source);
    await refresher.get();
    await refresher.refresh();
    const value = await refresher.refreshIfStale("t1");
    expect(value).toBe("t2");
    expect(counter.calls()).toBe(2);
  });

  test("refreshIfStale refreshes when the caller holds the current token", async () => {
    const counter = countingSource(["t1", "t2"]);
    const refresher = new TokenRefresher(counter.source);
    await refresher.get();
    const value = await refresher.refreshIfStale("t1");
    expect(value).toBe("t2");
    expect(counter.calls()).toBe(2);
  });

  test("reset() forces the next get() to refresh again", async () => {
    const counter = countingSource(["t1", "t2"]);
    const refresher = new TokenRefresher(counter.source);
    expect(await refresher.get()).toBe("t1");
    refresher.reset();
    expect(await refresher.get()).toBe("t2");
    expect(counter.calls()).toBe(2);
  });

  test("a failed refresh clears the in-flight promise so retries can proceed", async () => {
    let attempts = 0;
    const refresher = new TokenRefresher(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("invalid_grant");
      }
      return "t2";
    });
    await expect(refresher.refresh()).rejects.toThrow("invalid_grant");
    expect(await refresher.refresh()).toBe("t2");
    expect(attempts).toBe(2);
  });

  test("withAuth attaches the bearer token to every request", async () => {
    const mock = chaosFetch([{ status: 200, body: { AppInstances: [] } }]);
    const refresher = new TokenRefresher(countingSource(["t1"]).source);
    const client = createClient({ fetch: withAuth(mock.fetch, refresher) });
    await client.listAppInstances();
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("t1");
  });

  test("a 401 triggers exactly one refresh for a burst of parallel requests", async () => {
    let rejects = 0;
    const base: FetchLike = async () => {
      if (rejects < 4) {
        rejects += 1;
        return new Response(JSON.stringify({ message: "expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ AppInstances: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const counter = countingSource(["t1", "t2"], 10);
    const refresher = new TokenRefresher(counter.source);
    const client = new ChimeIdentityClient({ fetch: withAuth(base, refresher), maxRetries: 0 });
    const results = await Promise.all([
      client.listAppInstances(),
      client.listAppInstances(),
      client.listAppInstances(),
      client.listAppInstances(),
    ]);
    expect(results).toHaveLength(4);
    expect(counter.calls()).toBe(2);
  });

  test("a persistent 401 stops after the refresh budget", async () => {
    const mock = chaosFetch([{ status: 401, body: { message: "expired" } }]);
    const counter = countingSource(["t1", "t2"], 1);
    const refresher = new TokenRefresher(counter.source);
    const client = new ChimeIdentityClient({
      fetch: withAuth(mock.fetch, refresher, { maxRefreshRetries: 1 }),
      maxRetries: 0,
    });
    const error = await client.listAppInstances().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(mock.calls).toHaveLength(2);
    expect(counter.calls()).toBe(2);
  });

  test("a custom auth header name is honoured", async () => {
    const mock = chaosFetch([{ status: 200, body: {} }]);
    const refresher = new TokenRefresher(countingSource(["abc"]).source);
    const client = createClient({ fetch: withAuth(mock.fetch, refresher, { header: "X-Api-Key" }) });
    await client.listTagsForResource({ arn });
    expect(mock.calls[0]?.headers.get("X-Api-Key")).toBe("abc");
    expect(mock.calls[0]?.headers.get("Authorization")).toBeNull();
  });
});
