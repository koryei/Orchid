import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { SingleFlightTokenSource, createAuthorizedFetch } from "../src/auth";

const BASE = { subscriptionId: "sub-id", resourceGroupName: "rg1", circuitName: "circuit" };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("single-flight OAuth refresh", () => {
  test("collapses 25 concurrent refreshes into one upstream call", async () => {
    let refreshCalls = 0;
    const tokens = new SingleFlightTokenSource({
      refresh: async () => {
        refreshCalls += 1;
        await delay(10);
        return `token-${refreshCalls}`;
      },
    });
    const results = await Promise.all(Array.from({ length: 25 }, () => tokens.getToken()));
    expect(refreshCalls).toBe(1);
    expect(tokens.refreshCount).toBe(1);
    expect(new Set(results)).toEqual(new Set(["token-1"]));
  });

  test("caches the refreshed token for later callers", async () => {
    let refreshCalls = 0;
    const tokens = new SingleFlightTokenSource({
      refresh: async () => {
        refreshCalls += 1;
        return `token-${refreshCalls}`;
      },
    });
    await tokens.getToken();
    await tokens.getToken();
    await delay(1);
    await tokens.getToken();
    expect(refreshCalls).toBe(1);
    expect(tokens.current).toBe("token-1");
  });

  test("starts a new refresh after invalidation", async () => {
    let refreshCalls = 0;
    const tokens = new SingleFlightTokenSource({
      refresh: async () => {
        refreshCalls += 1;
        return `token-${refreshCalls}`;
      },
    });
    expect(await tokens.getToken()).toBe("token-1");
    tokens.invalidate();
    expect(tokens.current).toBeUndefined();
    expect(await tokens.getToken()).toBe("token-2");
    expect(refreshCalls).toBe(2);
  });

  test("a failed refresh clears the in-flight slot so callers can retry", async () => {
    let attempts = 0;
    const tokens = new SingleFlightTokenSource({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("identity endpoint unavailable");
        }
        return "token-after-recovery";
      },
    });
    await expect(tokens.getToken()).rejects.toThrow("identity endpoint unavailable");
    expect(tokens.pending).toBe(false);
    expect(await tokens.getToken()).toBe("token-after-recovery");
    expect(attempts).toBe(2);
  });

  test("rejects hostile tokens returned by the refresh", async () => {
    const tokens = new SingleFlightTokenSource({ refresh: async () => "bad\r\nX-Injected: 1" });
    await expect(tokens.getToken()).rejects.toThrow("Invalid CRLF sequence in token value");
    const empty = new SingleFlightTokenSource({ refresh: async () => "" });
    await expect(empty.getToken()).rejects.toThrow("Token must not be empty");
  });

  test("honours a pre-seeded token without refreshing", async () => {
    let refreshCalls = 0;
    const tokens = new SingleFlightTokenSource({
      initialToken: "seeded",
      refresh: async () => {
        refreshCalls += 1;
        return "fresh";
      },
    });
    expect(await tokens.getToken()).toBe("seeded");
    expect(refreshCalls).toBe(0);
  });

  test("refreshAfterUnauthorized reuses a token rotated by another caller", async () => {
    let refreshCalls = 0;
    const tokens = new SingleFlightTokenSource({
      initialToken: "stale",
      refresh: async () => {
        refreshCalls += 1;
        await delay(5);
        return "rotated";
      },
    });
    const first = await tokens.refreshAfterUnauthorized("stale");
    const second = await tokens.refreshAfterUnauthorized("stale");
    expect(first).toBe("rotated");
    expect(second).toBe("rotated");
    expect(refreshCalls).toBe(1);
  });
});

describe("authorized fetch with 401 recovery", () => {
  test("refreshes once for 8 concurrent 401 responses", async () => {
    let refreshCalls = 0;
    const validToken = "token-2";
    const tokens = new SingleFlightTokenSource({
      initialToken: "token-1",
      refresh: async () => {
        refreshCalls += 1;
        await delay(5);
        return validToken;
      },
    });
    const seen: string[] = [];
    const baseFetch: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      if (auth !== `Bearer ${validToken}`) {
        return jsonResponse({ code: "ExpiredAuthenticationToken" }, 401);
      }
      return jsonResponse({ ok: true });
    };
    const fetchImpl = createAuthorizedFetch(baseFetch, tokens);
    const responses = await Promise.all(
      Array.from({ length: 8 }, () => fetchImpl("https://management.azure.com/x"))
    );
    expect(refreshCalls).toBe(1);
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(seen.filter((value) => value === "Bearer token-1")).toHaveLength(8);
    expect(seen.filter((value) => value === "Bearer token-2")).toHaveLength(8);
  });

  test("does not retry a 401 twice when the refreshed token is rejected", async () => {
    let calls = 0;
    const tokens = new SingleFlightTokenSource({
      initialToken: "always-bad",
      refresh: async () => "still-bad",
    });
    const baseFetch: FetchLike = async () => {
      calls += 1;
      return jsonResponse({ code: "Unauthorized" }, 401);
    };
    const response = await createAuthorizedFetch(baseFetch, tokens)("https://management.azure.com/x");
    expect(response.status).toBe(401);
    expect(calls).toBe(2);
  });

  test("passes non-401 responses straight through", async () => {
    const tokens = new SingleFlightTokenSource({ initialToken: "t", refresh: async () => "u" });
    const baseFetch: FetchLike = async () => jsonResponse({ value: [] }, 503);
    const response = await createAuthorizedFetch(baseFetch, tokens)("https://management.azure.com/x");
    expect(response.status).toBe(503);
  });

  test("drives a full SDK call through the refreshed token", async () => {
    let refreshCalls = 0;
    const validToken = "fresh-token";
    const tokens = new SingleFlightTokenSource({
      initialToken: "expired-token",
      refresh: async () => {
        refreshCalls += 1;
        return validToken;
      },
    });
    const baseFetch: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth !== `Bearer ${validToken}`) {
        return jsonResponse({ code: "ExpiredAuthenticationToken" }, 401);
      }
      return jsonResponse({ name: "circuit" });
    };
    const client = new OrchidClient({ fetch: createAuthorizedFetch(baseFetch, tokens), maxRetries: 0 });
    const result = await client.expressRouteCircuitsGet(BASE);
    expect(result.name).toBe("circuit");
    expect(refreshCalls).toBe(1);
  });
});
