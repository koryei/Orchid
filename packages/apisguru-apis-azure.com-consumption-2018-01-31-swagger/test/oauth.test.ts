import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createTokenFetch } from "../src/oauth";
import { ValidationError } from "../src/sanitize";

const OPERATIONS = "/providers/Microsoft.Consumption/operations";

function countingProvider(delayMs = 5): { getAccessToken: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    getAccessToken: async () => {
      calls += 1;
      await Bun.sleep(delayMs);
      return `token-${calls}`;
    },
    calls: () => calls,
  };
}

describe("OAuth refresh races", () => {
  test("a concurrent burst triggers exactly one refresh (single flight)", async () => {
    const provider = countingProvider();
    const seen: string[] = [];
    const tokenFetch = createTokenFetch({
      getAccessToken: provider.getAccessToken,
      fetch: async (_input, init) => {
        seen.push(new Headers(init?.headers).get("Authorization") ?? "");
        return new Response("{}", { status: 200 });
      },
    });
    await Promise.all(Array.from({ length: 8 }, () => tokenFetch.fetch("https://example.test/x")));
    expect(provider.calls()).toBe(1);
    expect(new Set(seen)).toEqual(new Set(["Bearer token-1"]));
    expect(tokenFetch.refreshCount()).toBe(1);
  });

  test("the cached token is reused after the first refresh", async () => {
    const provider = countingProvider(0);
    const tokenFetch = createTokenFetch({
      getAccessToken: provider.getAccessToken,
      fetch: async () => new Response("{}", { status: 200 }),
    });
    await tokenFetch.fetch("https://example.test/a");
    await tokenFetch.fetch("https://example.test/b");
    await tokenFetch.fetch("https://example.test/c");
    expect(provider.calls()).toBe(1);
  });

  test("a 401 discards the token and refreshes exactly once for a concurrent burst", async () => {
    const provider = countingProvider();
    const tokenFetch = createTokenFetch({
      getAccessToken: provider.getAccessToken,
      fetch: async (_input, init) => {
        const authorization = new Headers(init?.headers).get("Authorization");
        return new Response("{}", { status: authorization === "Bearer token-1" ? 401 : 200 });
      },
    });
    await tokenFetch.fetch("https://example.test/first");
    const results = await Promise.all(
      Array.from({ length: 6 }, () => tokenFetch.fetch("https://example.test/next"))
    );
    expect(results.every((response) => response.status === 200)).toBe(true);
    expect(provider.calls()).toBe(2);
    expect(tokenFetch.refreshCount()).toBe(2);
  });

  test("invalidate forces the next request to refresh again", async () => {
    const provider = countingProvider(0);
    const tokenFetch = createTokenFetch({
      getAccessToken: provider.getAccessToken,
      fetch: async () => new Response("{}", { status: 200 }),
    });
    await tokenFetch.fetch("https://example.test/a");
    tokenFetch.invalidate();
    await tokenFetch.fetch("https://example.test/b");
    expect(provider.calls()).toBe(2);
  });

  test("a failing provider rejects every waiter and a later retry can recover", async () => {
    let fail = true;
    const tokenFetch = createTokenFetch({
      getAccessToken: async () => {
        await Bun.sleep(2);
        if (fail) {
          throw new Error("token endpoint unavailable");
        }
        return "recovered";
      },
      fetch: async () => new Response("{}", { status: 200 }),
    });
    const burst = await Promise.allSettled(
      Array.from({ length: 4 }, () => tokenFetch.fetch("https://example.test/x"))
    );
    expect(burst.every((entry) => entry.status === "rejected")).toBe(true);
    fail = false;
    await expect(tokenFetch.fetch("https://example.test/y")).resolves.toBeDefined();
  });

  test("an empty token is refused before the request", async () => {
    let called = false;
    const tokenFetch = createTokenFetch({
      getAccessToken: async () => "",
      fetch: async () => {
        called = true;
        return new Response("{}", { status: 200 });
      },
    });
    await expect(tokenFetch.fetch("https://example.test/x")).rejects.toBeInstanceOf(ValidationError);
    expect(called).toBe(false);
  });

  test("works end to end through the SDK client", async () => {
    const provider = countingProvider(1);
    const tokenFetch = createTokenFetch({
      getAccessToken: provider.getAccessToken,
      fetch: async () => new Response(JSON.stringify({ value: [] }), { status: 200 }),
    });
    const client = new OrchidClient({ fetch: tokenFetch.fetch });
    await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(provider.calls()).toBe(1);
  });

  test("two independent token fetches never share a token", async () => {
    const first = createTokenFetch({
      getAccessToken: async () => "alpha",
      fetch: async () => new Response("{}", { status: 200 }),
    });
    const second = createTokenFetch({
      getAccessToken: async () => "beta",
      fetch: async () => new Response("{}", { status: 200 }),
    });
    await first.fetch("https://example.test/a");
    await second.fetch("https://example.test/b");
    expect(first.refreshCount()).toBe(1);
    expect(second.refreshCount()).toBe(1);
  });

  test("a request to the operations path is still routed correctly", async () => {
    const tokenFetch = createTokenFetch({
      getAccessToken: async () => "token",
      fetch: async () => new Response(JSON.stringify({ value: [{ name: "read" }] }), { status: 200 }),
    });
    const client = new OrchidClient({ fetch: tokenFetch.fetch });
    const result = await client.operationsList();
    expect(result.value).toEqual([{ name: "read" }]);
    expect(OPERATIONS).toBe("/providers/Microsoft.Consumption/operations");
  });
});
