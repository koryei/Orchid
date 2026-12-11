import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { jsonResponse, startMockServer, type MockHandler, type MockServer } from "./mock-server";

let active: MockServer | null = null;

function serve(handlers: readonly MockHandler[]): MockServer {
  active = startMockServer(handlers);
  return active;
}

afterEach(() => {
  active?.stop();
  active = null;
});

const SCOPE = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  storageSyncServiceName: "sss",
  syncGroupName: "sg",
};

/** Token provider that counts invocations and resolves after a short delay. */
function countingProvider(delayMs = 5): { provider: () => Promise<string>; calls: () => number } {
  let calls = 0;
  return {
    calls: () => calls,
    provider: async () => {
      calls += 1;
      const mine = calls;
      await Bun.sleep(delayMs);
      return `token-${mine}`;
    },
  };
}

describe("OAuth: single-flight refresh", () => {
  test("concurrent cold-start requests share exactly one provider call", async () => {
    const server = serve([() => jsonResponse({ value: [] })]);
    const counter = countingProvider(10);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      tokenProvider: counter.provider,
      maxRetries: 0,
    });
    await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(counter.calls()).toBe(1);
    expect(server.count()).toBe(5);
    for (const request of server.requests) {
      expect(request.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("requests arriving while a refresh is in flight join it", async () => {
    const server = serve([() => jsonResponse({ value: [] })]);
    const counter = countingProvider(30);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      tokenProvider: counter.provider,
      maxRetries: 0,
    });
    const first = client.operationsList();
    await Bun.sleep(10);
    const joined = await Promise.all([client.operationsList(), client.operationsList()]);
    await first;
    expect(joined).toHaveLength(2);
    expect(counter.calls()).toBe(1);
    expect(server.count()).toBe(3);
  });

  test("a resolved token is cached for later sequential calls", async () => {
    const server = serve([() => jsonResponse({ value: [] })]);
    const counter = countingProvider(1);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      tokenProvider: counter.provider,
      maxRetries: 0,
    });
    await client.operationsList();
    await client.operationsList();
    await client.operationsList();
    expect(counter.calls()).toBe(1);
  });
});

describe("OAuth: 401 refresh races", () => {
  test("refreshes once on 401 and retries with the new token without spending a retry", async () => {
    const seen: (string | null)[] = [];
    const server = serve([
      (request) => {
        seen.push(request.headers.get("Authorization"));
        return jsonResponse({ error: { code: "ExpiredAuthenticationToken" } }, 401);
      },
      (request) => {
        seen.push(request.headers.get("Authorization"));
        return jsonResponse({ name: "sg" });
      },
    ]);
    const counter = countingProvider(1);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      tokenProvider: counter.provider,
      maxRetries: 0,
    });
    const result = await client.syncGroupsGet(SCOPE);
    expect(result).toEqual({ name: "sg" });
    expect(counter.calls()).toBe(2);
    expect(seen).toEqual(["Bearer token-1", "Bearer token-2"]);
  });

  test("concurrent 401 responses all recover and never replay a stale token", async () => {
    let served = 0;
    const server = serve([
      () => {
        served += 1;
        return served <= 4 ? jsonResponse({ error: { code: "ExpiredAuthenticationToken" } }, 401) : jsonResponse({ value: [] });
      },
    ]);
    const counter = countingProvider(5);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      tokenProvider: counter.provider,
      maxRetries: 0,
    });
    const results = await Promise.all([
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
      client.operationsList(),
    ]);
    expect(results).toHaveLength(4);
    expect(counter.calls()).toBeGreaterThanOrEqual(1);
    expect(server.count()).toBeGreaterThan(4);
    const retried = server.requests.filter((request) => request.index >= 4);
    expect(retried.length).toBeGreaterThan(0);
    for (const request of retried) {
      expect(request.headers.get("Authorization")).not.toBe("Bearer token-1");
    }
  });

  test("a persistent 401 stops after exactly one refresh and throws ApiError", async () => {
    const server = serve([() => jsonResponse({ error: { code: "ExpiredAuthenticationToken" } }, 401)]);
    const counter = countingProvider(1);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      tokenProvider: counter.provider,
      maxRetries: 2,
    });
    const error = await client.syncGroupsGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(server.count()).toBe(2);
    expect(counter.calls()).toBe(2);
  });

  test("does not refresh a static access token", async () => {
    const server = serve([() => jsonResponse({ error: { code: "ExpiredAuthenticationToken" } }, 401)]);
    const counter = countingProvider(1);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      accessToken: "static-token",
      tokenProvider: counter.provider,
      maxRetries: 0,
    });
    await expect(client.syncGroupsGet(SCOPE)).rejects.toThrow("HTTP 401");
    expect(counter.calls()).toBe(0);
    expect(server.count()).toBe(1);
  });
});

describe("OAuth: provider failure handling", () => {
  test("a rejected provider resets state so the next call retries it", async () => {
    const server = serve([() => jsonResponse({ value: [] })]);
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      tokenProvider: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("token endpoint unavailable");
        }
        return "recovered-token";
      },
    });
    await expect(client.operationsList()).rejects.toThrow("token endpoint unavailable");
    const result = await client.operationsList();
    expect(result).toEqual({ value: [] });
    expect(attempts).toBe(2);
    expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer recovered-token");
  });

  test("a provider returning undefined sends no Authorization header", async () => {
    const server = serve([() => jsonResponse({ value: [] })]);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      tokenProvider: async () => undefined,
    });
    await client.operationsList();
    expect(server.requests[0]?.headers.get("Authorization")).toBeNull();
  });

  test("never leaks the refreshed token into an error message", async () => {
    const server = serve([() => jsonResponse({ error: { code: "500" } }, 500)]);
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      maxRetries: 0,
      tokenProvider: async () => "secret-token-value",
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("secret-token-value");
    }
  });
});
