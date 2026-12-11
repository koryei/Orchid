import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { TokenManager, createAuthFetch } from "../src/auth";
import { createMockTransport, jsonReply } from "./mock";

const SUB = "subId";

interface RefreshCounter {
  calls: number;
}

/** A refresh function that resolves after a tick, counting invocations. */
function slowRefresh(counter: RefreshCounter, token: () => string): () => Promise<string> {
  return async () => {
    counter.calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 5));
    return token();
  };
}

describe("oauth: single-flight refresh", () => {
  test("concurrent resolves share exactly one refresh", async () => {
    const counter: RefreshCounter = { calls: 0 };
    const tokens = new TokenManager({ refresh: slowRefresh(counter, () => "token-a") });
    const values = await Promise.all(Array.from({ length: 20 }, () => tokens.resolve()));
    expect(counter.calls).toBe(1);
    expect(tokens.refreshes).toBe(1);
    expect(new Set(values)).toEqual(new Set(["token-a"]));
  });

  test("waiters observe the in-flight refresh instead of starting another", async () => {
    const counter: RefreshCounter = { calls: 0 };
    const tokens = new TokenManager({ refresh: slowRefresh(counter, () => "token-b") });
    const first = tokens.resolve();
    expect(tokens.inFlight).toBe(true);
    const second = tokens.resolve();
    await Promise.all([first, second]);
    expect(tokens.inFlight).toBe(false);
    expect(counter.calls).toBe(1);
    expect(tokens.current).toBe("token-b");
  });

  test("a cached token is reused without refreshing", async () => {
    const counter: RefreshCounter = { calls: 0 };
    const tokens = new TokenManager({
      initialToken: "seed",
      refresh: slowRefresh(counter, () => "fresh"),
    });
    expect(await tokens.resolve()).toBe("seed");
    expect(await tokens.resolve()).toBe("seed");
    expect(counter.calls).toBe(0);
  });

  test("a stale generation triggers one refresh shared by every stale caller", async () => {
    const counter: RefreshCounter = { calls: 0 };
    let issued = 0;
    const tokens = new TokenManager({
      initialToken: "token-0",
      refresh: slowRefresh(counter, () => {
        issued += 1;
        return `token-${issued}`;
      }),
    });
    const stale = tokens.generation;
    const results = await Promise.all(
      Array.from({ length: 8 }, () => tokens.resolve(stale))
    );
    expect(counter.calls).toBe(1);
    expect(new Set(results)).toEqual(new Set(["token-1"]));
  });

  test("a failed refresh is retried by the next caller", async () => {
    const counter: RefreshCounter = { calls: 0 };
    const tokens = new TokenManager({
      refresh: async () => {
        counter.calls += 1;
        if (counter.calls === 1) {
          throw new Error("refresh failed");
        }
        return "token-recovered";
      },
    });
    await expect(tokens.resolve()).rejects.toThrow("refresh failed");
    expect(tokens.inFlight).toBe(false);
    expect(await tokens.resolve()).toBe("token-recovered");
    expect(counter.calls).toBe(2);
  });

  test("invalidate forces the next resolve to refresh", async () => {
    const counter: RefreshCounter = { calls: 0 };
    const tokens = new TokenManager({
      initialToken: "old",
      refresh: slowRefresh(counter, () => "new"),
    });
    tokens.invalidate();
    expect(await tokens.resolve()).toBe("new");
    expect(counter.calls).toBe(1);
  });
});

describe("oauth: authenticated transport", () => {
  test("a burst of 401 responses causes exactly one refresh", async () => {
    const counter: RefreshCounter = { calls: 0 };
    const tokens = new TokenManager({ refresh: slowRefresh(counter, () => "token-1") });
    const transport = createMockTransport((call) =>
      call.headers.get("Authorization") === "Bearer token-0"
        ? jsonReply({ code: "Unauthorized" }, 401)
        : jsonReply({ value: [{ name: "ok" }] })
    );
    tokens.invalidate();
    const authFetch = createAuthFetch({ fetch: transport.fetch, tokens });
    const client = new OrchidClient({ fetch: authFetch, baseDelayMs: 1 });
    const results = await Promise.all(
      Array.from({ length: 6 }, () => client.listPeerings(SUB))
    );
    expect(counter.calls).toBe(1);
    expect(results.every((item) => item.value?.[0]?.name === "ok")).toBe(true);
  });

  test("every request carries the bearer token", async () => {
    const counter: RefreshCounter = { calls: 0 };
    const tokens = new TokenManager({
      initialToken: "token-x",
      refresh: slowRefresh(counter, () => "unused"),
    });
    const transport = createMockTransport(() => jsonReply({ value: [] }));
    const authFetch = createAuthFetch({ fetch: transport.fetch, tokens });
    await new OrchidClient({ fetch: authFetch }).listPeerings(SUB);
    expect(transport.calls[0]?.headers.get("Authorization")).toBe("Bearer token-x");
    expect(counter.calls).toBe(0);
  });

  test("a second 401 is returned once the auth retry budget is spent", async () => {
    const counter: RefreshCounter = { calls: 0 };
    const tokens = new TokenManager({ refresh: slowRefresh(counter, () => "token-y") });
    const transport = createMockTransport(() => jsonReply({ code: "Unauthorized" }, 401));
    const authFetch = createAuthFetch({ fetch: transport.fetch, tokens, maxAuthRetries: 1 });
    const client = new OrchidClient({ fetch: authFetch, maxRetries: 0 });
    const error = await client.listPeerings(SUB).catch((caught: unknown) => caught);
    expect(error instanceof Error).toBe(true);
    expect(transport.calls).toHaveLength(2);
    expect(counter.calls).toBe(1);
  });
});
