import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SingleFlightTokenProvider, withTokenRefresh } from "../src/auth";
import { RemediationsClient } from "../src/client";
import { startChaosMock, type ChaosMock } from "./mock-server";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const REMEDIATION = "storageRemediation";
const EXCHANGE_DELAY_MS = 50;

let mock: ChaosMock;

beforeAll(async () => {
  mock = await startChaosMock();
});

afterAll(() => {
  mock.stop();
});

beforeEach(() => {
  mock.reset();
});

function countingExchange(): { exchange: () => Promise<string>; count: () => number } {
  let issued = 0;
  return {
    exchange: async () => {
      issued += 1;
      const token = `token-v${issued}`;
      await new Promise((resolve) => setTimeout(resolve, EXCHANGE_DELAY_MS));
      return token;
    },
    count: () => issued,
  };
}

describe("OAuth single-flight refresh", () => {
  test("ten concurrent callers trigger exactly one exchange", async () => {
    const { exchange, count } = countingExchange();
    const provider = new SingleFlightTokenProvider(exchange);
    const tokens = await Promise.all(Array.from({ length: 10 }, () => provider.getToken()));
    expect(count()).toBe(1);
    expect(provider.refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("subsequent callers reuse the cached token without a new exchange", async () => {
    const { exchange, count } = countingExchange();
    const provider = new SingleFlightTokenProvider(exchange);
    const first = await provider.getToken();
    const second = await provider.getToken();
    expect(count()).toBe(1);
    expect(second).toBe(first);
  });

  test("invalidate forces exactly one new exchange", async () => {
    const { exchange, count } = countingExchange();
    const provider = new SingleFlightTokenProvider(exchange);
    const first = await provider.getToken();
    provider.invalidate();
    const second = await provider.getToken();
    expect(count()).toBe(2);
    expect(second).not.toBe(first);
  });

  test("a failed exchange is not cached and can be retried", async () => {
    let attempts = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("identity endpoint down");
      }
      return "token-recovered";
    });
    await expect(provider.getToken()).rejects.toThrow("identity endpoint down");
    await expect(provider.getToken()).resolves.toBe("token-recovered");
    expect(attempts).toBe(2);
  });

  test("concurrent callers all observe the same failure", async () => {
    let attempts = 0;
    const provider = new SingleFlightTokenProvider(async () => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, EXCHANGE_DELAY_MS));
      throw new Error("boom");
    });
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => provider.getToken()));
    expect(attempts).toBe(1);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
  });

  test("a 401 triggers one refresh and the request is replayed with the new token", async () => {
    mock.script(
      { status: 401, body: { error: { code: "ExpiredAuthenticationToken" } } },
      { status: 200, body: { value: [] } }
    );
    const { exchange, count } = countingExchange();
    const provider = new SingleFlightTokenProvider(exchange);
    const client = new RemediationsClient({
      baseUrl: mock.baseUrl,
      maxRetries: 0,
      fetch: withTokenRefresh(globalThis.fetch, provider),
    });
    await expect(client.listForSubscription(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(count()).toBe(2);
    expect(mock.requests).toHaveLength(2);
    expect(mock.requests[0]?.authorization).toBe("Bearer token-v1");
    expect(mock.requests[1]?.authorization).toBe("Bearer token-v2");
  });

  test("a second 401 after the replay is surfaced as an ApiError", async () => {
    mock.always({ status: 401, body: { error: { code: "ExpiredAuthenticationToken" } } });
    const provider = new SingleFlightTokenProvider(async () => "token-x");
    const client = new RemediationsClient({
      baseUrl: mock.baseUrl,
      maxRetries: 0,
      fetch: withTokenRefresh(globalThis.fetch, provider),
    });
    const error = await client.getAtSubscription(SUBSCRIPTION, REMEDIATION).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as { status?: number }).status).toBe(401);
    expect(mock.requests).toHaveLength(2);
  });

  test("concurrent requests racing a 401 share one refresh", async () => {
    mock.script(
      { status: 401 },
      { status: 401 },
      { status: 401 },
      { status: 200, body: { value: [] } },
      { status: 200, body: { value: [] } },
      { status: 200, body: { value: [] } }
    );
    const { exchange, count } = countingExchange();
    const provider = new SingleFlightTokenProvider(exchange);
    const client = new RemediationsClient({
      baseUrl: mock.baseUrl,
      maxRetries: 0,
      fetch: withTokenRefresh(globalThis.fetch, provider),
    });
    const results = await Promise.all([
      client.listForSubscription(SUBSCRIPTION),
      client.listForSubscription(SUBSCRIPTION),
      client.listForSubscription(SUBSCRIPTION),
    ]);
    expect(results).toHaveLength(3);
    expect(count()).toBe(2);
  });

  test("a non-401 failure is returned untouched without refreshing", async () => {
    mock.always({ status: 403, body: { error: { code: "Forbidden" } } });
    const { exchange, count } = countingExchange();
    const provider = new SingleFlightTokenProvider(exchange);
    const client = new RemediationsClient({
      baseUrl: mock.baseUrl,
      maxRetries: 0,
      fetch: withTokenRefresh(globalThis.fetch, provider),
    });
    await expect(client.getAtSubscription(SUBSCRIPTION, REMEDIATION)).rejects.toThrow("HTTP 403");
    expect(count()).toBe(1);
  });

  test("the refreshed token is not leaked into error messages", async () => {
    mock.always({ status: 500, body: { error: { message: "token-v2 rejected" } } });
    const provider = new SingleFlightTokenProvider(async () => "token-v2");
    const client = new RemediationsClient({
      baseUrl: mock.baseUrl,
      maxRetries: 0,
      token: "token-v2",
      fetch: withTokenRefresh(globalThis.fetch, provider),
    });
    const error = await client.getAtSubscription(SUBSCRIPTION, REMEDIATION).catch((err: unknown) => err);
    expect((error as Error).message).not.toContain("token-v2");
  });
});
