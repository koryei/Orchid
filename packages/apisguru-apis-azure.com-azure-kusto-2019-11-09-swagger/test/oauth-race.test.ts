import { afterEach, describe, expect, test } from "bun:test";
import { SingleFlightTokenProvider, createTokenProvider } from "../src/auth";
import { ApiError, OrchidClient } from "../src/client";
import { createMockRegistry, json, sleep, type MockRegistry } from "./mock-server";

const registry: MockRegistry = createMockRegistry();
afterEach(() => registry.stopAll());

const SUB = "12345678-1234-1234-1234-123456789098";
const scope = { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "cluster" };

function countingFetcher(delayMs = 5, ttlSeconds = 3600) {
  const state = { calls: 0, contexts: [] as number[] };
  const fetcher = async (ctx: { exchange: number }) => {
    state.calls += 1;
    state.contexts.push(ctx.exchange);
    await sleep(delayMs);
    return { accessToken: `token-${state.calls}`, expiresInSeconds: ttlSeconds };
  };
  return { state, fetcher };
}

describe("single-flight OAuth refresh", () => {
  test("100 concurrent callers trigger exactly one token exchange", async () => {
    const { state, fetcher } = countingFetcher();
    const provider = createTokenProvider(fetcher);
    const tokens = await Promise.all(Array.from({ length: 100 }, () => provider.getToken()));
    expect(state.calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(tokens[0]).toBe("token-1");
    expect(provider.exchangeCount).toBe(1);
  });

  test("the cached token is reused until it nears expiry", async () => {
    let clock = 0;
    const { state, fetcher } = countingFetcher(1, 100);
    const provider = new SingleFlightTokenProvider(fetcher, { now: () => clock, skewMs: 10_000 });
    await provider.getToken();
    clock = 50_000;
    await provider.getToken();
    expect(state.calls).toBe(1);
    clock = 95_000;
    await provider.getToken();
    expect(state.calls).toBe(2);
  });

  test("refresh() joins an exchange that is already running", async () => {
    const { state, fetcher } = countingFetcher(10);
    const provider = createTokenProvider(fetcher);
    const first = provider.getToken();
    await sleep(1);
    expect(provider.isRefreshing).toBe(true);
    const joined = provider.refresh();
    await Promise.all([first, joined]);
    expect(state.calls).toBe(1);
  });

  test("invalidate() forces a new exchange on the next call", async () => {
    const { state, fetcher } = countingFetcher(1);
    const provider = createTokenProvider(fetcher);
    await provider.getToken();
    provider.invalidate();
    expect(provider.cachedToken).toBeUndefined();
    await provider.getToken();
    expect(state.calls).toBe(2);
  });

  test("a failed exchange rejects every waiter and is retried afterwards", async () => {
    let attempts = 0;
    const provider = createTokenProvider(async () => {
      attempts += 1;
      await sleep(2);
      if (attempts === 1) {
        throw new Error("refresh token revoked");
      }
      return { accessToken: "recovered" };
    });
    const waiters = Array.from({ length: 5 }, () => provider.getToken().catch((err: unknown) => err));
    const results = await Promise.all(waiters);
    expect(results.every((entry) => entry instanceof Error)).toBe(true);
    expect(attempts).toBe(1);
    expect(provider.isRefreshing).toBe(false);
    expect(await provider.getToken()).toBe("recovered");
    expect(attempts).toBe(2);
  });

  test("an empty access token from the endpoint is rejected", async () => {
    const provider = createTokenProvider(async () => ({ accessToken: "" }));
    await expect(provider.getToken()).rejects.toThrow("empty access token");
    expect(provider.cachedToken).toBeUndefined();
  });

  test("getAuthHeader uses the token type reported by the endpoint", async () => {
    const provider = createTokenProvider(async () => ({ accessToken: "abc", tokenType: "Bearer" }));
    expect(await provider.getAuthHeader()).toBe("Bearer abc");
  });

  test("the SDK authenticates every request through one shared provider", async () => {
    const server = registry.mock(() => json({ value: [] }));
    let exchanges = 0;
    const provider = createTokenProvider(async () => {
      exchanges += 1;
      await sleep(2);
      return { accessToken: "shared-token" };
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, getAuthHeader: () => provider.getAuthHeader() });
    await Promise.all([
      client.clustersList({ subscriptionId: SUB }),
      client.clustersGet(scope),
      client.operationsList(),
      client.databasesGet({ ...scope, databaseName: "db" }),
    ]);
    expect(exchanges).toBe(1);
    const authHeaders = server.requests().map((entry) => entry.headers.get("Authorization"));
    expect(authHeaders.every((value) => value === "Bearer shared-token")).toBe(true);
  });

  test("a token race does not leak a stale token into a later request", async () => {
    const server = registry.mock(() => json({ ok: true }));
    let issued = 0;
    const provider = createTokenProvider(async () => {
      issued += 1;
      return { accessToken: `token-${issued}` };
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, getAuthHeader: () => provider.getAuthHeader() });
    await client.operationsList();
    provider.invalidate();
    await client.operationsList();
    const headers = server.requests().map((entry) => entry.headers.get("Authorization"));
    expect(headers).toEqual(["Bearer token-1", "Bearer token-2"]);
  });
});

describe("stateful mock server", () => {
  test("behaviour changes per request and the request log is complete", async () => {
    const server = registry.mock((_req, hit) => (hit < 3 ? json({ hit }, 503) : json({ hit })));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    const result = await client.clustersList({ subscriptionId: SUB });
    expect(result as unknown).toEqual({ hit: 3 });
    expect(server.hits()).toBe(3);
    const logged = server.requests();
    expect(logged).toHaveLength(3);
    expect(logged[0]?.method).toBe("GET");
    expect(logged[0]?.query).toContain("api-version=2019-11-09");
  });

  test("POST bodies are forwarded verbatim to the mock", async () => {
    const server = registry.mock(() => json({ ok: true }));
    const client = new OrchidClient({ baseUrl: server.baseUrl });
    const payload = { name: "db", kind: "ReadWrite", properties: { softDeletePeriod: "P1D" } };
    await client.databasesCreateOrUpdate({ ...scope, databaseName: "db", body: payload });
    const entry = server.requests()[0];
    expect(entry?.method).toBe("PUT");
    expect(JSON.parse(entry?.body ?? "{}")).toEqual(payload);
  });

  test("a 401 from the mock surfaces as ApiError with the ARM error body", async () => {
    const server = registry.mock(() => json({ error: { code: "AuthenticationFailed" } }, 401));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.clustersGet(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ error: { code: "AuthenticationFailed" } });
    }
  });
});
