import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { startChaosServer, type ChaosServer } from "./support/chaos-server";

const SUB = "s1";
const RG = "rg1";
const SVC = "svc1";
const SG = "sg1";

let server: ChaosServer;

beforeAll(() => {
  server = startChaosServer();
});

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

function client(overrides: {
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  token?: string;
  tokenProvider?: () => Promise<string> | string;
} = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.baseUrl,
    fetch: (input, init) => fetch(input, init),
    baseDelayMs: 1,
    maxRetries: 2,
    ...overrides,
  });
}

async function failure(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the request to fail");
}

describe("chaos: 429 rate limiting", () => {
  test("honours a numeric Retry-After before retrying", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [
      { kind: "json", status: 429, body: { error: { code: "Throttled" } }, headers: { "Retry-After": "1" } },
      { kind: "json", body: { value: [{ name: "op" }] } },
    ]);
    const started = Date.now();
    const result = await client().operationsList();
    const elapsed = Date.now() - started;
    expect(result.value?.[0]?.name).toBe("op");
    expect(elapsed).toBeGreaterThanOrEqual(900);
    expect(server.hits).toHaveLength(2);
  });

  test("falls back to exponential backoff when Retry-After is absent", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [
      { kind: "json", status: 429, body: { error: { code: "Throttled" } } },
      { kind: "json", status: 429, body: { error: { code: "Throttled" } } },
      { kind: "json", body: { value: [] } },
    ]);
    const started = Date.now();
    await client({ baseDelayMs: 5 }).operationsList();
    expect(Date.now() - started).toBeLessThan(900);
    expect(server.hits).toHaveLength(3);
  });

  test("ignores an unparsable Retry-After value", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [
      {
        kind: "json",
        status: 429,
        body: { error: { code: "Throttled" } },
        headers: { "Retry-After": "later please" },
      },
      { kind: "json", body: { value: [] } },
    ]);
    await client().operationsList();
    expect(server.hits).toHaveLength(2);
  });

  test("surfaces ApiError once 429 retries are exhausted", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [
      { kind: "json", status: 429, body: { error: { code: "Throttled" } } },
    ]);
    const error = await failure(client({ maxRetries: 2 }).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "Throttled" } });
    }
    expect(server.hits).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries the 502, 503 and 504 sequence until the service recovers", async () => {
    server.route("/storageSyncServices/svc1/syncGroups/sg1", [
      { kind: "json", status: 502, body: { error: { code: "BadGateway" } } },
      { kind: "json", status: 503, body: { error: { code: "Unavailable" } } },
      { kind: "json", status: 504, body: { error: { code: "GatewayTimeout" } } },
      { kind: "json", body: { name: SG, properties: { syncGroupStatus: "OK" } } },
    ]);
    const result = await client({ maxRetries: 3 }).syncGroupsGet(SUB, RG, SVC, SG);
    expect(result.properties?.syncGroupStatus).toBe("OK");
    expect(server.hits).toHaveLength(4);
    expect(server.hits.map((hit) => hit.method)).toEqual(["GET", "GET", "GET", "GET"]);
  });

  test("keeps retrying while the outage persists and then reports the last status", async () => {
    server.route("/storageSyncServices/svc1/workflows", [
      { kind: "json", status: 503, body: { error: { code: "Unavailable" } } },
    ]);
    const error = await failure(client({ maxRetries: 2 }).workflowsListByStorageSyncService(SUB, RG, SVC));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(server.hits).toHaveLength(3);
  });

  test("does not retry non-retryable 500 responses", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [
      { kind: "json", status: 500, body: { error: { code: "Internal" } } },
    ]);
    const error = await failure(client({ maxRetries: 3 }).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
    }
    expect(server.hits).toHaveLength(1);
  });

  test("retries a connection reset caused by a truncated response stream", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "truncated" }]);
    const error = await failure(client({ maxRetries: 1 }).operationsList());
    expect(error.message).toContain("/providers/Microsoft.StorageSync/operations");
    expect(server.hits.length).toBeGreaterThanOrEqual(2);
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("aborts a hanging request with AbortController and retries it", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [
      { kind: "hang", ms: 400 },
      { kind: "json", body: { value: [{ name: "recovered" }] } },
    ]);
    const started = Date.now();
    const result = await client({ timeoutMs: 40, maxRetries: 1 }).operationsList();
    expect(result.value?.[0]?.name).toBe("recovered");
    expect(Date.now() - started).toBeLessThan(350);
    expect(server.hits).toHaveLength(2);
  });

  test("reports a timeout error when every attempt hangs", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "hang", ms: 400 }]);
    const started = Date.now();
    const error = await failure(client({ timeoutMs: 30, maxRetries: 0 }).operationsList());
    expect(Date.now() - started).toBeLessThan(350);
    expect(error.message).toContain("/providers/Microsoft.StorageSync/operations");
  });

  test("honours a caller signal during a hang", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "hang", ms: 400 }]);
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);
    const started = Date.now();
    const error = await failure(
      client({ timeoutMs: 5_000, maxRetries: 0 }).operationsList({ signal: controller.signal })
    );
    expect(Date.now() - started).toBeLessThan(350);
    expect(error.message).toContain("/providers/Microsoft.StorageSync/operations");
  });

  test("keeps the timeout lower than the hang for a slow nested endpoint", async () => {
    server.route("/syncGroups/sg1/cloudEndpoints/ce1/restoreheartbeat", [
      { kind: "hang", ms: 300 },
      { kind: "empty", status: 204 },
    ]);
    await client({ timeoutMs: 30, maxRetries: 1 }).cloudEndpointsRestoreHeartbeat(SUB, RG, SVC, SG, "ce1");
    expect(server.hits).toHaveLength(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [{ kind: "malformed" }]);
    const error = await failure(client({ maxRetries: 0 }).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
  });

  test("keeps the raw text body of a malformed error response", async () => {
    server.route("/providers/Microsoft.StorageSync/operations", [
      { kind: "malformed", status: 500 },
    ]);
    const error = await failure(client({ maxRetries: 0 }).operationsList());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe('{"value": [1,');
    }
  });

  test("resolves undefined for an empty 204 response", async () => {
    server.route("/syncGroups/sg1", [{ kind: "empty", status: 204 }]);
    await expect(client().syncGroupsDelete(SUB, RG, SVC, SG)).resolves.toBeUndefined();
    expect(server.hits[0]?.method).toBe("DELETE");
  });

  test("resolves undefined for an empty 200 body", async () => {
    server.route("/syncGroups/sg1", [{ kind: "empty", status: 200 }]);
    await expect(client().syncGroupsGet(SUB, RG, SVC, SG)).resolves.toBeUndefined();
  });

  test("still parses a valid body after an empty 204 on the same route", async () => {
    server.route("/syncGroups/sg1", [
      { kind: "empty", status: 204 },
      { kind: "json", body: { name: SG } },
    ]);
    const first = await client().syncGroupsGet(SUB, RG, SVC, SG);
    const second = await client().syncGroupsGet(SUB, RG, SVC, SG);
    expect(first).toBeUndefined();
    expect(second?.name).toBe(SG);
  });
});

describe("chaos: stateful request accounting", () => {
  test("sends api-version and the encoded path on every attempt", async () => {
    server.route("/syncGroups", [{ kind: "json", status: 503, body: {} }, { kind: "json", body: { value: [] } }]);
    await client({ maxRetries: 1 }).syncGroupsListByStorageSyncService(SUB, RG, SVC);
    expect(server.hits).toHaveLength(2);
    for (const hit of server.hits) {
      expect(hit.apiVersion).toBe("2019-02-01");
      expect(hit.path).toBe(
        `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.StorageSync/storageSyncServices/${SVC}/syncGroups`
      );
    }
  });

  test("keeps concurrent requests to different routes independent", async () => {
    server.route("/workflows/wf1", [{ kind: "json", status: 502, body: {} }, { kind: "json", body: { name: "wf1" } }]);
    server.route("/registeredServers", [{ kind: "json", body: { value: [{ name: "srv" }] } }]);
    const shared = client({ maxRetries: 2 });
    const [workflow, servers] = await Promise.all([
      shared.workflowsGet(SUB, RG, SVC, "wf1"),
      shared.registeredServersListByStorageSyncService(SUB, RG, SVC),
    ]);
    expect(workflow.name).toBe("wf1");
    expect(servers.value?.[0]?.name).toBe("srv");
  });

  test("retries a network failure raised by the transport", async () => {
    let calls = 0;
    const flaky = new OrchidClient({
      baseUrl: server.baseUrl,
      baseDelayMs: 1,
      maxRetries: 2,
      fetch: async (input, init) => {
        calls += 1;
        if (calls === 1) {
          throw new TypeError("fetch failed");
        }
        return fetch(input, init);
      },
    });
    const result = await flaky.operationsList();
    expect(result.value).toEqual([]);
    expect(calls).toBe(2);
  });
});
