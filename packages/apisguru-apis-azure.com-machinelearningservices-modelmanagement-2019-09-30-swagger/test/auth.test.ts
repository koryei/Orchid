import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import {
  SingleFlightTokenSource,
  createAuthenticatedFetch,
  type TokenProvider,
  type TokenRequestContext,
} from "../src/auth";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "my-resource-group";
const WS = "my-workspace";
const SCOPE_PARAMS = { subscriptionId: SUB, resourceGroup: RG, workspace: WS };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Token provider that counts refreshes and resolves after a microtask delay. */
function countingProvider(tokens: readonly string[] = ["token-1", "token-2", "token-3"]): TokenProvider & { count: number } {
  const provider = {
    count: 0,
    async getToken(_context: TokenRequestContext): Promise<string> {
      const index = Math.min(provider.count, tokens.length - 1);
      provider.count += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return tokens[index] ?? "token-fallback";
    },
  };
  return provider;
}

describe("OAuth single-flight refresh", () => {
  test("concurrent acquires share exactly one refresh", async () => {
    const provider = countingProvider();
    const source = new SingleFlightTokenSource(provider);
    const results = await Promise.all(Array.from({ length: 25 }, () => source.acquire()));
    expect(new Set(results)).toEqual(new Set(["token-1"]));
    expect(provider.count).toBe(1);
    expect(source.refreshes).toBe(1);
  });

  test("a cached token is reused until it expires", async () => {
    let clock = 1_000;
    const provider = countingProvider();
    const source = new SingleFlightTokenSource(provider, { ttlMs: 100, now: () => clock });
    expect(await source.acquire()).toBe("token-1");
    clock += 50;
    expect(await source.acquire()).toBe("token-1");
    expect(provider.count).toBe(1);
    clock += 60;
    expect(await source.acquire()).toBe("token-2");
    expect(provider.count).toBe(2);
  });

  test("a rejected token forces a refresh even while cached", async () => {
    const provider = countingProvider();
    const source = new SingleFlightTokenSource(provider);
    const first = await source.acquire();
    const second = await source.acquire(first);
    expect(second).toBe("token-2");
    expect(provider.count).toBe(2);
    expect(await source.acquire(first)).toBe("token-2");
    expect(provider.count).toBe(2);
  });

  test("invalidate drops the cache", async () => {
    const provider = countingProvider();
    const source = new SingleFlightTokenSource(provider);
    await source.acquire();
    source.invalidate();
    await source.acquire();
    expect(provider.count).toBe(2);
  });

  test("a failed refresh does not poison later acquires", async () => {
    let calls = 0;
    const provider: TokenProvider = {
      async getToken(): Promise<string> {
        calls += 1;
        if (calls === 1) {
          throw new Error("refresh boom");
        }
        return "recovered";
      },
    };
    const source = new SingleFlightTokenSource(provider);
    await expect(source.acquire()).rejects.toThrow("refresh boom");
    await expect(source.acquire()).resolves.toBe("recovered");
    expect(calls).toBe(2);
  });

  test("forceRefresh is set when a token was rejected", async () => {
    const seen: boolean[] = [];
    const provider: TokenProvider = {
      async getToken(context): Promise<string> {
        seen.push(context.forceRefresh);
        return `t-${seen.length}`;
      },
    };
    const source = new SingleFlightTokenSource(provider);
    const first = await source.acquire();
    await source.acquire(first);
    expect(seen).toEqual([false, true]);
  });
});

describe("authenticated fetch", () => {
  test("attaches the bearer token to every request", async () => {
    const headers: (string | null)[] = [];
    const transport: FetchLike = async (_input, init) => {
      headers.push(new Headers(init?.headers).get("Authorization"));
      return json({ value: [] });
    };
    const auth = createAuthenticatedFetch({ provider: countingProvider(), fetch: transport });
    const client = new OrchidClient({ fetch: auth, ...SCOPE_PARAMS });
    await client.listAssets();
    await client.listModels();
    expect(headers).toEqual(["Bearer token-1", "Bearer token-1"]);
    expect(auth.tokens.refreshes).toBe(1);
  });

  test("a burst of 401 responses triggers exactly one refresh", async () => {
    const provider = countingProvider();
    let rejected = 0;
    const transport: FetchLike = async (_input, init) => {
      const header = new Headers(init?.headers).get("Authorization");
      if (header === "Bearer token-1") {
        rejected += 1;
        return json({ code: "Unauthorized" }, 401);
      }
      return json({ value: [] });
    };
    const auth = createAuthenticatedFetch({ provider, fetch: transport });
    const client = new OrchidClient({ fetch: auth, ...SCOPE_PARAMS });
    const results = await Promise.all(Array.from({ length: 12 }, () => client.listAssets()));
    expect(results).toHaveLength(12);
    expect(results.every((result) => Array.isArray(result.value))).toBe(true);
    expect(rejected).toBe(12);
    expect(provider.count).toBe(2);
  });

  test("401 after the refresh budget is exhausted is returned to the SDK", async () => {
    const provider = countingProvider();
    const transport: FetchLike = async () => json({ code: "Unauthorized" }, 401);
    const auth = createAuthenticatedFetch({ provider, fetch: transport, maxAuthRetries: 1 });
    const client = new OrchidClient({ fetch: auth, maxRetries: 0, ...SCOPE_PARAMS });
    const error = await client.getAsset("a:1").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("401");
    }
    expect(provider.count).toBe(2);
  });

  test("concurrent 401s collapse into a single provider call per token", async () => {
    const provider = countingProvider();
    const source = new SingleFlightTokenSource(provider);
    const stale = await source.acquire();
    const refreshed = await Promise.all(Array.from({ length: 30 }, () => source.acquire(stale)));
    expect(new Set(refreshed)).toEqual(new Set(["token-2"]));
    expect(provider.count).toBe(2);
  });
});
