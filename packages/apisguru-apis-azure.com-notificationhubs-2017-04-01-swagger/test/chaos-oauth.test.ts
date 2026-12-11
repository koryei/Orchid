import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { TokenCache } from "../src/security";
import { startChaosServer, type ChaosServer } from "./chaos-server";

const SUB = "sub-123";
const RG = "rg-one";
const NS = "ns-one";
const params = { subscriptionId: SUB, resourceGroupName: RG, namespaceName: NS };

let srv: ChaosServer;

beforeEach(() => {
  srv = startChaosServer(15);
});

afterEach(() => {
  srv.stop();
});

/** Token provider that fetches a bearer token from the chaos OAuth endpoint. */
function oauthProvider(): () => Promise<string> {
  return async () => {
    const response = await fetch(`${srv.baseUrl}/oauth/token`, { method: "POST" });
    const payload = (await response.json()) as { access_token: string };
    return payload.access_token;
  };
}

describe("OAuth refresh races", () => {
  test("concurrent client calls collapse into one refresh", async () => {
    const client = new OrchidClient({
      baseUrl: srv.baseUrl,
      subscriptionId: SUB,
      tokenProvider: oauthProvider(),
    });
    const results = await Promise.all([
      client.operationsList(),
      client.namespacesList(params),
      client.namespacesGet(params),
      client.notificationHubsList(params),
      client.namespacesListAuthorizationRules(params),
    ]);
    expect(results).toHaveLength(5);
    expect(srv.tokenRequests()).toBe(1);
    expect(srv.issuedTokens()).toBe(1);
    for (const request of srv.requests) {
      expect(request.authorization).toBe("Bearer chaos-token-1");
    }
  });

  test("ten parallel namespaces_get calls share one refresh", async () => {
    const client = new OrchidClient({
      baseUrl: srv.baseUrl,
      subscriptionId: SUB,
      tokenProvider: oauthProvider(),
    });
    await Promise.all(Array.from({ length: 10 }, () => client.namespacesGet(params)));
    expect(srv.tokenRequests()).toBe(1);
    expect(srv.requests).toHaveLength(10);
  });

  test("a 401 invalidates the token so the next call refreshes exactly once", async () => {
    srv.script([{ kind: "json", status: 401, body: { code: "ExpiredAuthenticationToken" } }]);
    const client = new OrchidClient({
      baseUrl: srv.baseUrl,
      subscriptionId: SUB,
      maxRetries: 0,
      tokenProvider: oauthProvider(),
    });
    await expect(client.namespacesGet(params)).rejects.toThrow("HTTP 401");
    expect(srv.tokenRequests()).toBe(1);

    await client.namespacesGet(params);
    expect(srv.tokenRequests()).toBe(2);
    expect(srv.requests[1]?.authorization).toBe("Bearer chaos-token-2");
  });

  test("a rejected refresh is not cached and is retried by the next caller", async () => {
    let attempts = 0;
    const cache = new TokenCache(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("identity provider unavailable");
      }
      return "recovered-token";
    });
    await expect(cache.get()).rejects.toThrow("identity provider unavailable");
    expect(cache.current).toBeNull();
    expect(await cache.get()).toBe("recovered-token");
    expect(attempts).toBe(2);
  });

  test("concurrent callers all observe the same rejection", async () => {
    let attempts = 0;
    const cache = new TokenCache(async () => {
      attempts += 1;
      throw new Error("refresh denied");
    });
    const outcomes = await Promise.allSettled([cache.get(), cache.get(), cache.get()]);
    expect(outcomes.every((outcome) => outcome.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
  });

  test("an expired token triggers exactly one refresh for a concurrent burst", async () => {
    let now = 0;
    let issued = 0;
    const cache = new TokenCache(
      async () => {
        issued += 1;
        return `ttl-token-${issued}`;
      },
      { ttlMs: 100, now: () => now }
    );
    expect(await cache.get()).toBe("ttl-token-1");
    now = 50;
    expect(await cache.get()).toBe("ttl-token-1");
    now = 150;
    const burst = await Promise.all(Array.from({ length: 8 }, () => cache.get()));
    expect(new Set(burst)).toEqual(new Set(["ttl-token-2"]));
    expect(issued).toBe(2);
  });

  test("the bearer token never leaks into a tool result or an error message", async () => {
    srv.script([
      {
        kind: "json",
        status: 403,
        body: { code: "AuthorizationFailed", message: "Bearer chaos-token-1 rejected" },
      },
    ]);
    const client = new OrchidClient({
      baseUrl: srv.baseUrl,
      subscriptionId: SUB,
      maxRetries: 0,
      tokenProvider: oauthProvider(),
    });
    const error = await client.namespacesGet(params).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("chaos-token-1");
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("sequential calls reuse the cached token instead of refreshing again", async () => {
    const client = new OrchidClient({
      baseUrl: srv.baseUrl,
      subscriptionId: SUB,
      tokenProvider: oauthProvider(),
    });
    await client.operationsList();
    await client.operationsList();
    await client.operationsList();
    expect(srv.tokenRequests()).toBe(1);
    expect(srv.requests).toHaveLength(3);
  });

  test("a refresh racing with a 401 settles on a single fresh token", async () => {
    srv.script([{ kind: "json", status: 401, body: { code: "ExpiredAuthenticationToken" } }]);
    const client = new OrchidClient({
      baseUrl: srv.baseUrl,
      subscriptionId: SUB,
      maxRetries: 0,
      tokenProvider: oauthProvider(),
    });
    const first = client.namespacesGet(params).catch((err: unknown) => err);
    const second = client.notificationHubsList(params);
    const [failed, ok] = await Promise.all([first, second]);
    expect(failed instanceof Error).toBe(true);
    expect(ok).toEqual({ value: [] });
    expect(srv.tokenRequests()).toBeLessThanOrEqual(2);
    expect(srv.requests.length).toBe(2);
  });
});
