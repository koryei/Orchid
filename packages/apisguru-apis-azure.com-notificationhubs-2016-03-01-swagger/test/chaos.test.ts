import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type ClientOptions } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { HUB, HUB_NAME, NAMESPACE, NAMESPACE_NAME, RESOURCE_GROUP, RULE_NAME, SUB_ID } from "./fixtures";
import { startChaosServer, jsonReply, type ChaosPlan, type ChaosServer } from "./chaos-server";

const NAMESPACE_PARAMS = { resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE_NAME } as const;
const HUB_PARAMS = { ...NAMESPACE_PARAMS, notificationHubName: HUB_NAME } as const;
const RULE_PARAMS = { ...NAMESPACE_PARAMS, authorizationRuleName: RULE_NAME } as const;

const servers: ChaosServer[] = [];

async function chaos(plan: ChaosPlan): Promise<ChaosServer> {
  const server = await startChaosServer(plan);
  servers.push(server);
  return server;
}

function clientFor(server: ChaosServer, overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: server.origin,
    subscriptionId: SUB_ID,
    maxRetries: 2,
    baseDelayMs: 1,
    timeoutMs: 2_000,
    ...overrides,
  });
}

async function capturedError(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run();
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    return new Error(String(error));
  }
  throw new Error("expected the call to reject");
}

afterEach(async () => {
  while (servers.length > 0) {
    const server = servers.pop();
    if (server) {
      await server.stop();
    }
  }
});

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("honours a numeric Retry-After before the retry succeeds", async () => {
    const server = await chaos((call) =>
      call === 1 ? jsonReply(429, { code: "TooManyRequests" }, { "Retry-After": "0" }) : jsonReply(200, NAMESPACE)
    );
    const client = clientFor(server);
    const started = Date.now();
    const namespace = await client.getNamespace(NAMESPACE_PARAMS);
    expect(namespace.name).toBe(NAMESPACE_NAME);
    expect(server.hits()).toBe(2);
    expect(Date.now() - started).toBeLessThan(1_500);
  });

  test("caps an absurd Retry-After instead of sleeping for hours", async () => {
    const server = await chaos((call) =>
      call === 1 ? jsonReply(429, { code: "TooManyRequests" }, { "Retry-After": "3600" }) : jsonReply(200, HUB)
    );
    const client = clientFor(server);
    const started = Date.now();
    await client.getNotificationHub(HUB_PARAMS);
    const elapsed = Date.now() - started;
    expect(server.hits()).toBe(2);
    expect(elapsed).toBeLessThan(4_000);
  });

  test("falls back to exponential base delay for a non-numeric Retry-After", async () => {
    const server = await chaos((call) =>
      call === 1 ? jsonReply(429, { code: "TooManyRequests" }, { "Retry-After": "later please" }) : jsonReply(200, HUB)
    );
    const client = clientFor(server, { baseDelayMs: 5 });
    await client.getNotificationHub(HUB_PARAMS);
    expect(server.hits()).toBe(2);
  });

  test("ignores a Retry-After HTTP-date in the past", async () => {
    const server = await chaos((call) =>
      call === 1
        ? jsonReply(429, { code: "TooManyRequests" }, { "Retry-After": new Date(Date.now() - 60_000).toUTCString() })
        : jsonReply(200, HUB)
    );
    const client = clientFor(server, { baseDelayMs: 5 });
    const started = Date.now();
    await client.getNotificationHub(HUB_PARAMS);
    expect(server.hits()).toBe(2);
    expect(Date.now() - started).toBeLessThan(1_500);
  });

  test("surfaces ApiError with the 429 status once retries are exhausted", async () => {
    const server = await chaos(() => jsonReply(429, { code: "TooManyRequests" }, { "Retry-After": "0" }));
    const client = clientFor(server, { maxRetries: 1 });
    const error = await capturedError(() => client.listAllNamespaces());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(server.hits()).toBe(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries a ${status} outage and then succeeds`, async () => {
      const server = await chaos((call) =>
        call <= 2 ? jsonReply(status, { code: `Transient${status}` }) : jsonReply(200, HUB)
      );
      const client = clientFor(server);
      const hub = await client.getNotificationHub(HUB_PARAMS);
      expect(hub.name).toBe(HUB_NAME);
      expect(server.hits()).toBe(3);
    });
  }

  test("gives up after maxRetries transient failures", async () => {
    const server = await chaos(() => jsonReply(503, { code: "ServiceUnavailable" }));
    const client = clientFor(server, { maxRetries: 2 });
    const error = await capturedError(() => client.listNotificationHubs(NAMESPACE_PARAMS));
    expect(error instanceof ApiError).toBe(true);
    expect(server.hits()).toBe(3);
  });

  test("does not retry a 500 server error", async () => {
    const server = await chaos(() => jsonReply(500, { code: "InternalServerError" }));
    const client = clientFor(server, { maxRetries: 3 });
    const error = await capturedError(() => client.listAllNamespaces());
    expect(error instanceof ApiError).toBe(true);
    expect(server.hits()).toBe(1);
  });

  test("retries a network failure thrown by fetch", async () => {
    let attempts = 0;
    const client = new OrchidClient({
      baseUrl: "http://127.0.0.1:1",
      subscriptionId: SUB_ID,
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("connection reset");
        }
        return new Response(JSON.stringify(HUB), { status: 200 });
      },
    });
    const hub = await client.getNotificationHub(HUB_PARAMS);
    expect(hub.name).toBe(HUB_NAME);
    expect(attempts).toBe(2);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request after the configured timeout", async () => {
    const server = await chaos(() => ({ status: 200, body: JSON.stringify(HUB), delayMs: 400 }));
    const client = clientFor(server, { timeoutMs: 40, maxRetries: 0 });
    const started = Date.now();
    const error = await capturedError(() => client.getNotificationHub(HUB_PARAMS));
    expect(error.message).toContain("Request timed out");
    expect(Date.now() - started).toBeLessThan(400);
  });

  test("retries after a timeout and succeeds on the next attempt", async () => {
    const server = await chaos((call) =>
      call === 1 ? { status: 200, body: JSON.stringify(HUB), delayMs: 400 } : jsonReply(200, HUB)
    );
    const client = clientFor(server, { timeoutMs: 60, maxRetries: 1 });
    const hub = await client.getNotificationHub(HUB_PARAMS);
    expect(hub.name).toBe(HUB_NAME);
    expect(server.hits()).toBe(2);
  });

  test("rejects with the caller abort reason, not a retry", async () => {
    const server = await chaos(() => ({ status: 200, body: JSON.stringify(HUB), delayMs: 400 }));
    const controller = new AbortController();
    const client = clientFor(server, { timeoutMs: 2_000, maxRetries: 2 });
    const pending = client.getNotificationHub(HUB_PARAMS, { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await capturedError(() => pending);
    expect(error.message).toBe("Request aborted by caller");
    expect(server.hits()).toBe(1);
  });

  test("does not start a request when the signal is already aborted", async () => {
    const server = await chaos(() => jsonReply(200, HUB));
    const controller = new AbortController();
    controller.abort();
    const client = clientFor(server);
    const error = await capturedError(() => client.getNotificationHub(HUB_PARAMS, { signal: controller.signal }));
    expect(error.message).toBe("Request aborted by caller");
    expect(server.hits()).toBe(0);
  });
});
