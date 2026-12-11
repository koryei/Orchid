import { describe, expect, test } from "bun:test";
import { createTokenProvider, oauthFetch, type FetchImpl } from "../src/auth";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("OAuth single-flight token refresh", () => {
  test("concurrent callers share one refresh", async () => {
    let refreshes = 0;
    const provider = createTokenProvider({
      refresh: async () => {
        refreshes += 1;
        await delay(10);
        return "token-a";
      },
    });
    const tokens = await Promise.all(Array.from({ length: 8 }, () => provider.getToken()));
    expect(refreshes).toBe(1);
    expect(provider.refreshCount).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-a"]));
  });

  test("a cached token is reused without refreshing", async () => {
    let refreshes = 0;
    const provider = createTokenProvider({
      refresh: async () => {
        refreshes += 1;
        return "token-a";
      },
    });
    await provider.getToken();
    await provider.getToken();
    expect(refreshes).toBe(1);
  });

  test("a failed refresh clears the in-flight slot", async () => {
    let attempts = 0;
    const provider = createTokenProvider({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("identity unavailable");
        return "token-b";
      },
    });
    await expect(provider.getToken()).rejects.toThrow("identity unavailable");
    await expect(provider.getToken()).resolves.toBe("token-b");
    expect(attempts).toBe(2);
  });

  test("concurrent 401 responses trigger exactly one refresh", async () => {
    let refreshes = 0;
    let token = "token-1";
    const provider = createTokenProvider({
      initialToken: token,
      refresh: async () => {
        refreshes += 1;
        await delay(5);
        token = "token-2";
        return token;
      },
    });
    let calls = 0;
    const baseFetch: FetchImpl = async (_input, init) => {
      calls += 1;
      const header = new Headers(init?.headers).get("Authorization");
      return header === "Bearer token-2"
        ? new Response(JSON.stringify({ ok: true }), { status: 200 })
        : new Response(JSON.stringify({ message: "expired" }), { status: 401 });
    };
    const authed = oauthFetch(provider, baseFetch);
    const results = await Promise.all(Array.from({ length: 6 }, () => authed("https://arm.test/ops")));
    expect(refreshes).toBe(1);
    expect(results.every((response) => response.status === 200)).toBe(true);
    expect(calls).toBe(12);
  });

  test("a 401 whose refresh returns the same token is not replayed", async () => {
    let calls = 0;
    const provider = createTokenProvider({
      initialToken: "token-1",
      refresh: async () => "token-1",
    });
    const authed = oauthFetch(provider, async () => {
      calls += 1;
      return new Response(null, { status: 401 });
    });
    const response = await authed("https://arm.test/ops");
    expect(response.status).toBe(401);
    expect(calls).toBe(1);
  });

  test("invalidate only clears the token it was given", async () => {
    let refreshes = 0;
    const provider = createTokenProvider({
      initialToken: "token-1",
      refresh: async () => {
        refreshes += 1;
        return "token-2";
      },
    });
    provider.invalidate("stale-token");
    await expect(provider.getToken()).resolves.toBe("token-1");
    provider.invalidate("token-1");
    await expect(provider.getToken()).resolves.toBe("token-2");
    expect(refreshes).toBe(1);
  });

  test("bearer header is attached to every request", async () => {
    const seen: string[] = [];
    const provider = createTokenProvider({ initialToken: "abc", refresh: async () => "abc" });
    const authed = oauthFetch(provider, async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return new Response(null, { status: 204 });
    });
    await authed("https://arm.test/a");
    await authed("https://arm.test/b");
    expect(seen).toEqual(["Bearer abc", "Bearer abc"]);
  });

  test("a 401 on one request does not leak the stale token to the next", async () => {
    let token = "token-1";
    const provider = createTokenProvider({
      initialToken: token,
      refresh: async () => {
        token = "token-2";
        return token;
      },
    });
    const seen: string[] = [];
    const authed = oauthFetch(provider, async (_input, init) => {
      const header = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(header);
      return header === "Bearer token-2" ? new Response(null, { status: 204 }) : new Response(null, { status: 401 });
    });
    await authed("https://arm.test/a");
    await authed("https://arm.test/b");
    expect(seen).toEqual(["Bearer token-1", "Bearer token-2", "Bearer token-2"]);
  });
});
