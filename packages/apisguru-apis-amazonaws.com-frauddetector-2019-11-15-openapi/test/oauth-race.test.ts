import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  FraudDetectorClient,
  type Credentials,
  type CredentialsProvider,
} from "../src/client";
import { StatefulMockServer, jsonScenario } from "./mock-server";

let server: StatefulMockServer;
let baseUrl: string;

beforeEach(async () => {
  server = new StatefulMockServer();
  baseUrl = await server.start();
});

afterEach(async () => {
  await server.stop();
});

const SECRET = "tok_race_secret_value";

interface ProviderState {
  calls: number;
  active: number;
  maxActive: number;
  fail: boolean;
  ttlMs: number;
}

/** Slow, counted provider so overlapping refreshes would be observable. */
function slowProvider(state: ProviderState): CredentialsProvider {
  return async (): Promise<Credentials> => {
    state.calls += 1;
    state.active += 1;
    state.maxActive = Math.max(state.maxActive, state.active);
    await Bun.sleep(5);
    state.active -= 1;
    if (state.fail) {
      throw new Error(`token endpoint rejected Bearer ${SECRET}`);
    }
    return {
      headers: { Authorization: `Bearer ${SECRET}-${state.calls}` },
      expiresAt: Date.now() + state.ttlMs,
    };
  };
}

function newState(overrides: Partial<ProviderState> = {}): ProviderState {
  return { calls: 0, active: 0, maxActive: 0, fail: false, ttlMs: 60_000, ...overrides };
}

function client(state: ProviderState, maxRetries = 2): FraudDetectorClient {
  return new FraudDetectorClient({
    baseUrl,
    fetch: globalThis.fetch,
    credentials: slowProvider(state),
    maxRetries,
    baseDelayMs: 1,
  });
}

describe("oauth: single-flight refresh", () => {
  test("ten concurrent calls share exactly one refresh", async () => {
    server.setFallback(jsonScenario({ labels: [] }));
    const state = newState();
    const api = client(state);
    await Promise.all(Array.from({ length: 10 }, () => api.getLabels()));
    expect(state.calls).toBe(1);
    expect(state.maxActive).toBe(1);
    expect(server.hits).toBe(10);
  });

  test("a cached token is reused until it expires", async () => {
    server.setFallback(jsonScenario({ labels: [] }));
    const state = newState();
    const api = client(state);
    await api.getLabels();
    await api.getLabels();
    expect(state.calls).toBe(1);
  });

  test("an expired token triggers exactly one refresh for the next burst", async () => {
    server.setFallback(jsonScenario({ labels: [] }));
    const state = newState({ ttlMs: 5 });
    const api = client(state);
    await api.getLabels();
    await Bun.sleep(20);
    await Promise.all([api.getLabels(), api.getLabels(), api.getLabels()]);
    expect(state.calls).toBe(2);
    expect(server.hits).toBe(4);
  });

  test("invalidateCredentials forces a refresh on the next call", async () => {
    server.setFallback(jsonScenario({ labels: [] }));
    const state = newState();
    const api = client(state);
    await api.getLabels();
    api.invalidateCredentials();
    await api.getLabels();
    expect(state.calls).toBe(2);
  });

  test("every request of a burst carries the same refreshed token", async () => {
    server.setFallback(jsonScenario({ labels: [] }));
    const state = newState();
    const api = client(state);
    await Promise.all([api.getLabels(), api.getOutcomes(), api.getModels()]);
    const tokens = new Set(server.requests.map((r) => r.headers.get("Authorization")));
    expect(tokens.size).toBe(1);
    expect([...tokens][0]).toBe(`Bearer ${SECRET}-1`);
  });
});

describe("oauth: refresh failures and races", () => {
  test("a failed refresh rejects every waiter without leaking the token", async () => {
    server.setFallback(jsonScenario({ labels: [] }));
    const state = newState({ fail: true });
    const api = client(state);
    const results = await Promise.allSettled([api.getLabels(), api.getOutcomes(), api.getModels()]);
    expect(results.every((r) => r.status === "rejected")).toBe(true);
    for (const result of results) {
      if (result.status === "rejected") {
        const message =
          result.reason instanceof Error ? result.reason.message : String(result.reason);
        expect(message).not.toContain(SECRET);
        expect(message).toContain("[REDACTED]");
      }
    }
    expect(state.calls).toBe(1);
    expect(server.hits).toBe(0);
  });

  test("a retry after failure starts a fresh single refresh", async () => {
    server.setFallback(jsonScenario({ labels: [] }));
    const state = newState({ fail: true });
    const api = client(state);
    await Promise.allSettled([api.getLabels(), api.getLabels()]);
    state.fail = false;
    await api.getLabels();
    expect(state.calls).toBe(2);
    expect(server.hits).toBe(1);
  });

  test("refreshes serialize instead of overlapping", async () => {
    server.setFallback(jsonScenario({ labels: [] }));
    const state = newState({ ttlMs: 1 });
    const api = client(state);
    await Promise.all(Array.from({ length: 6 }, () => api.getLabels()));
    expect(state.maxActive).toBe(1);
  });

  test("a 429 on the API retries with the same token", async () => {
    server.enqueue({ status: 429, body: "", headers: { "Retry-After": "0" } }, jsonScenario({}));
    const state = newState();
    await client(state).getLabels();
    expect(state.calls).toBe(1);
    expect(server.hits).toBe(2);
  });

  test("credentials are never written into error bodies", async () => {
    server.setFallback(jsonScenario({ __type: "AccessDeniedException", message: "denied" }, 403));
    const state = newState();
    try {
      await client(state).getLabels();
      throw new Error("expected a 403");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      expect(message).not.toContain(SECRET);
    }
  });
});
