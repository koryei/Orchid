import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, createClient } from "../src/client.js";
import {
  createMockState,
  emptyScenario,
  jsonScenario,
  rawScenario,
  resetMockState,
  startMockServer,
  type MockServer,
  type MockState,
} from "./mock-server.js";

const state: MockState = createMockState();
const server: MockServer = startMockServer(state);

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  resetMockState(state);
});

function client(overrides: Record<string, unknown> = {}) {
  return createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 2, ...overrides });
}

const BUDGET = {
  id: "/subscriptions/sub-1/providers/Microsoft.Consumption/budgets/TestBudget",
  name: "TestBudget",
  type: "Microsoft.Consumption/budgets",
  properties: {
    amount: 100.65,
    category: "Cost",
    timeGrain: "Monthly",
    timePeriod: { startDate: "2017-10-01T00:00:00Z" },
  },
};

describe("429 rate limiting with Retry-After", () => {
  test("honours Retry-After seconds and then succeeds", async () => {
    state.queue.push(jsonScenario({ error: "throttled" }, 429, { "Retry-After": "1" }));
    state.queue.push(jsonScenario({ value: [BUDGET] }));
    const started = Date.now();
    const result = await client().listBudgets({ scope: "subscriptions/sub-1" });
    expect(result?.value?.length).toBe(1);
    expect(state.hits).toBe(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("caps a hostile Retry-After at the 2000ms ceiling", async () => {
    state.queue.push(jsonScenario({ error: "throttled" }, 429, { "Retry-After": "99999" }));
    state.queue.push(emptyScenario(204));
    const started = Date.now();
    await client().deleteBudget({ scope: "subscriptions/sub-1", budgetName: "b" });
    const elapsed = Date.now() - started;
    expect(state.hits).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(1900);
    expect(elapsed).toBeLessThan(6000);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    state.queue.push(jsonScenario({ error: "throttled" }, 429));
    state.queue.push(jsonScenario({ value: [] }));
    const result = await client({ baseDelayMs: 5 }).listOperations();
    expect(result?.value).toEqual([]);
    expect(state.hits).toBe(2);
  });

  test("exhausts retries on a persistent 429 and throws ApiError", async () => {
    for (let i = 0; i < 3; i++) state.queue.push(jsonScenario({ error: "throttled" }, 429, { "Retry-After": "0" }));
    try {
      await client().listOperations();
      throw new Error("expected a failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(429);
    }
    expect(state.hits).toBe(3);
  });
});

describe("502/503/504 transient outage retries", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a ${status} and recovers on the next attempt`, async () => {
      state.queue.push(jsonScenario({ error: "outage" }, status));
      state.queue.push(jsonScenario({ value: [{ name: "forecastId1" }] }));
      const result = await client().listForecasts({ subscriptionId: "sub-1" });
      expect(result?.value?.[0]?.name).toBe("forecastId1");
      expect(state.hits).toBe(2);
    });
  }

  test("gives up after maxRetries exhausted on repeated 503", async () => {
    for (let i = 0; i < 3; i++) state.queue.push(jsonScenario({ error: "unavailable" }, 503));
    await expect(client().listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(state.hits).toBe(3);
  });

  test("retries a 500 then surfaces the final ApiError", async () => {
    for (let i = 0; i < 3; i++) state.queue.push(jsonScenario({ error: "boom" }, 500));
    try {
      await client().listOperations();
      throw new Error("expected a failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(500);
    }
    expect(state.hits).toBe(3);
  });
});

describe("AbortController timeouts", () => {
  test("aborts a hanging request and throws", async () => {
    state.queue.push({ status: 200, body: "{}", delayMs: 250, headers: { "content-type": "application/json" } });
    const started = Date.now();
    await expect(client({ timeoutMs: 20, maxRetries: 0 }).listOperations()).rejects.toBeDefined();
    expect(Date.now() - started).toBeLessThan(240);
  });

  test("retries after a timeout and succeeds when the server recovers", async () => {
    state.queue.push({ status: 200, body: "{}", delayMs: 250, headers: { "content-type": "application/json" } });
    state.queue.push(jsonScenario({ value: [{ name: "op" }] }));
    const result = await client({ timeoutMs: 25, maxRetries: 1 }).listOperations();
    expect(result?.value?.[0]?.name).toBe("op");
    expect(state.hits).toBe(2);
  });

  test("a fast response is not aborted by the timeout", async () => {
    state.queue.push(jsonScenario({ value: [] }));
    await expect(client({ timeoutMs: 2000 }).listOperations()).resolves.toBeDefined();
  });
});

describe("malformed and empty payloads", () => {
  test("throws ApiError on truncated JSON", async () => {
    state.queue.push(rawScenario('{"value": [', 200));
    try {
      await client().listOperations();
      throw new Error("expected a failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(200);
    }
  });

  test("throws ApiError on an HTML error page with status 200", async () => {
    state.queue.push(rawScenario("<html>gateway</html>", 200));
    await expect(client().listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("returns undefined for an empty 204 No Content", async () => {
    state.queue.push(emptyScenario(204));
    await expect(client().deleteBudget({ scope: "subscriptions/sub-1", budgetName: "b" })).resolves.toBeUndefined();
  });

  test("returns undefined for an empty 202 Accepted on download", async () => {
    state.queue.push(emptyScenario(202));
    await expect(client().downloadUsageDetails({ scope: "subscriptions/sub-1" })).resolves.toBeUndefined();
  });

  test("parses an empty JSON object body without throwing", async () => {
    state.queue.push(jsonScenario({}));
    const result = await client().getBudget({ scope: "subscriptions/sub-1", budgetName: "b" });
    expect(result).toEqual({});
  });

  test("strips prototype-polluting keys from a hostile response", async () => {
    state.queue.push(rawScenario('{"value":[{"__proto__":{"polluted":true},"name":"ok"}]}', 200));
    const result = await client().listOperations();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(result?.value?.[0]?.name).toBe("ok");
  });
});
