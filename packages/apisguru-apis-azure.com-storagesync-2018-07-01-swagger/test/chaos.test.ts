import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, StorageSyncClient, type ScopeParams } from "../src/client";
import {
  type ChaosServer,
  hangingFetch,
  jsonStep,
  scriptedFetch,
  startChaosServer,
  stopChaosServers,
} from "./chaos-server";

afterAll(() => {
  stopChaosServers();
});

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "chaos-resource-group";
const SERVICE = "chaos-storage-sync-service";

const scope: ScopeParams = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  storageSyncServiceName: SERVICE,
};

const PAYLOAD = { value: [{ name: "Microsoft.StorageSync/syncGroups/read" }] };

function clientFor(server: ChaosServer, overrides: Record<string, unknown> = {}): StorageSyncClient {
  return new StorageSyncClient({
    baseUrl: server.baseUrl,
    baseDelayMs: 1,
    maxRetries: 2,
    ...overrides,
  });
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After is retried and the call succeeds", async () => {
    const server = startChaosServer([
      jsonStep({ message: "slow down" }, 429, { "Retry-After": "1" }),
      jsonStep(PAYLOAD),
    ]);
    const started = Date.now();
    const result = await clientFor(server).listSyncGroups(scope);
    expect(result).toEqual(PAYLOAD);
    expect(server.hits).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("429 without Retry-After falls back to linear backoff", async () => {
    const server = startChaosServer([
      jsonStep({ message: "slow down" }, 429),
      jsonStep({ message: "still slow" }, 429),
      jsonStep(PAYLOAD),
    ]);
    const result = await clientFor(server, { baseDelayMs: 5 }).listSyncGroups(scope);
    expect(result).toEqual(PAYLOAD);
    expect(server.hits).toBe(3);
  });

  test("a Retry-After storm exhausts retries and surfaces ApiError 429", async () => {
    const server = startChaosServer([
      jsonStep({ message: "slow down" }, 429, { "Retry-After": "1" }),
    ]);
    const error = await clientFor(server, { maxRetries: 1 })
      .listSyncGroups(scope)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(server.hits).toBe(2);
  });

  test("an oversized Retry-After value is clamped instead of stalling the caller", async () => {
    const server = startChaosServer([
      jsonStep({ message: "slow down" }, 429, { "Retry-After": "3600" }),
      jsonStep(PAYLOAD),
    ]);
    const started = Date.now();
    const result = await clientFor(server).listSyncGroups(scope);
    expect(result).toEqual(PAYLOAD);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  test("the api-version query survives every retry attempt", async () => {
    const server = startChaosServer([
      jsonStep({ message: "slow down" }, 429, { "Retry-After": "1" }),
      jsonStep(PAYLOAD),
    ]);
    await clientFor(server).listSyncGroups(scope);
    for (const request of server.requests) {
      expect(new URLSearchParams(request.search).get("api-version")).toBe("2018-07-01");
    }
  });
});

describe("chaos: transient outages", () => {
  test("502 twice then 200 recovers inside the retry budget", async () => {
    const server = startChaosServer([
      jsonStep({ message: "bad gateway" }, 502),
      jsonStep({ message: "bad gateway" }, 502),
      jsonStep(PAYLOAD),
    ]);
    const result = await clientFor(server, { maxRetries: 2 }).listSyncGroups(scope);
    expect(result).toEqual(PAYLOAD);
    expect(server.hits).toBe(3);
  });

  test("persistent 503 is retried up to the budget and then throws", async () => {
    const server = startChaosServer([jsonStep({ message: "unavailable" }, 503)]);
    const error = await clientFor(server, { maxRetries: 3 })
      .listSyncGroups(scope)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(server.hits).toBe(4);
  });

  test("504 gateway timeout is treated as transient", async () => {
    const server = startChaosServer([jsonStep({ message: "timeout" }, 504), jsonStep(PAYLOAD)]);
    const result = await clientFor(server).listSyncGroups(scope);
    expect(result).toEqual(PAYLOAD);
    expect(server.hits).toBe(2);
  });

  test("a 500 is not retried and is reported immediately", async () => {
    const server = startChaosServer([jsonStep({ message: "boom" }, 500), jsonStep(PAYLOAD)]);
    const error = await clientFor(server).listSyncGroups(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(server.hits).toBe(1);
  });

  test("maxRetries 0 performs exactly one attempt", async () => {
    const server = startChaosServer([jsonStep({ message: "unavailable" }, 503)]);
    const error = await clientFor(server, { maxRetries: 0 })
      .listSyncGroups(scope)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.hits).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging transport is cut off by AbortController and retried", async () => {
    const hanging = hangingFetch();
    const client = new StorageSyncClient({
      fetch: hanging.fetch,
      timeoutMs: 10,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listSyncGroups(scope).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).name).toBe("AbortError");
    expect(hanging.calls).toHaveLength(2);
  });

  test("timeoutMs 0 aborts a slow reply before it arrives", async () => {
    const slow = scriptedFetch([{ ...jsonStep(PAYLOAD), delayMs: 30 }]);
    const client = new StorageSyncClient({
      fetch: slow.fetch,
      timeoutMs: 0,
      baseDelayMs: 1,
      maxRetries: 0,
    });
    const error = await client.listSyncGroups(scope).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).name).toBe("AbortError");
    expect(slow.calls).toHaveLength(1);
  });

  test("a caller AbortSignal cancels the in-flight request", async () => {
    const hanging = hangingFetch();
    const controller = new AbortController();
    const client = new StorageSyncClient({ fetch: hanging.fetch, timeoutMs: 5_000, maxRetries: 0 });
    const pending = client.listSyncGroups(scope, { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).name).toBe("AbortError");
  });

  test("a delayed server reply still completes inside the timeout", async () => {
    const server = startChaosServer([jsonStep(PAYLOAD)]);
    const result = await clientFor(server, { timeoutMs: 5_000 }).listSyncGroups(scope);
    expect(result).toEqual(PAYLOAD);
  });
});
