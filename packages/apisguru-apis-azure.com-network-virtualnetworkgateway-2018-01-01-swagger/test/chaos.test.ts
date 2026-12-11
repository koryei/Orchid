import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, parseRetryAfter } from "../src/client";
import { type ChaosMock, malformed, noContent, ok, rateLimited, startChaosMock } from "./mock-server";

const SUB = "subid";
const RG = "rg1";
const GW = "vpngw";
const PARAMS = { subscriptionId: SUB, resourceGroupName: RG, virtualNetworkGatewayName: GW };

let mock: ChaosMock;

beforeEach(() => {
  mock = startChaosMock();
});

afterEach(() => {
  mock.stop();
});

interface ClientOverrides {
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly authToken?: string;
}

function makeClient(overrides: ClientOverrides = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: mock.baseUrl,
    fetch: (input, init) => fetch(input, init),
    maxRetries: 0,
    baseDelayMs: 1,
    ...overrides,
  });
}

async function caught(promise: Promise<unknown>): Promise<unknown> {
  return promise.catch((error: unknown) => error);
}

describe("chaos: rate limits and retry-after", () => {
  test("429 with Retry-After is retried and then succeeds", async () => {
    mock.queue([rateLimited("0"), ok({ name: GW })]);
    const result: unknown = await makeClient({ maxRetries: 2 }).virtualNetworkGatewaysGet(PARAMS);
    expect(result).toEqual({ name: GW });
    expect(mock.count()).toBe(2);
  });

  test("429 exhausts retries and surfaces ApiError with the status", async () => {
    mock.queue([rateLimited("0")]);
    const error = await caught(
      makeClient({ maxRetries: 1 }).virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(mock.count()).toBe(2);
  });

  test("Retry-After seconds and HTTP dates both parse to milliseconds", () => {
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("")).toBeUndefined();
    expect(parseRetryAfter("not-a-date")).toBeUndefined();
    const future = new Date(Date.now() + 60_000).toUTCString();
    const parsed = parseRetryAfter(future);
    expect(parsed).toBeDefined();
    expect(parsed ?? 0).toBeGreaterThan(50_000);
  });

  test("a retried request replays the same method, body and headers", async () => {
    mock.queue([rateLimited("0"), ok({ value: "key" }, 200)]);
    const client = makeClient({ maxRetries: 2, authToken: "token-a" });
    await client.connectionsSetSharedKey(
      { subscriptionId: SUB, resourceGroupName: RG, virtualNetworkGatewayConnectionName: "conn" },
      { value: "secret-value" }
    );
    expect(mock.count()).toBe(2);
    const [first, second] = mock.hits;
    expect(first?.method).toBe("PUT");
    expect(second?.method).toBe("PUT");
    expect(first?.authorization).toBe("Bearer token-a");
    expect(second?.authorization).toBe("Bearer token-a");
    expect(first?.url.pathname).toBe(second?.url.pathname);
  });
});

describe("chaos: transient outages", () => {
  test("502 is retried once and then succeeds", async () => {
    mock.queue([{ status: 502, body: { message: "bad gateway" } }, ok({ value: [] })]);
    const result = await makeClient({ maxRetries: 1 }).virtualNetworkGatewaysList({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result).toEqual({ value: [] });
    expect(mock.count()).toBe(2);
  });

  test("503 and 504 are both retried before the final success", async () => {
    mock.queue([{ status: 503 }, { status: 504 }, ok({ value: [] })]);
    const result = await makeClient({ maxRetries: 2 }).virtualNetworkGatewaysList({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result).toEqual({ value: [] });
    expect(mock.count()).toBe(3);
  });

  test("an exhausted 503 outage throws ApiError with the last status", async () => {
    mock.queue([{ status: 503, body: { message: "down" } }]);
    const error = await caught(
      makeClient({ maxRetries: 1 }).virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(mock.count()).toBe(2);
  });

  test("a 500 is never retried", async () => {
    mock.queue([{ status: 500, body: { message: "boom" } }]);
    await expect(
      makeClient({ maxRetries: 3 }).virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("HTTP 500");
    expect(mock.count()).toBe(1);
  });

  test("a 404 is never retried and keeps the parsed body", async () => {
    mock.queue([{ status: 404, body: { code: "NotFound" } }]);
    const error = await caught(makeClient({ maxRetries: 3 }).virtualNetworkGatewaysGet(PARAMS));
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: "NotFound" });
    }
    expect(mock.count()).toBe(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is aborted by the per-attempt timeout", async () => {
    mock.queue([{ status: 200, body: {}, delayMs: 400 }]);
    const started = Date.now();
    const error = await caught(makeClient({ timeoutMs: 25, maxRetries: 0 }).virtualNetworkGatewaysGet(PARAMS));
    const elapsed = Date.now() - started;
    expect(error instanceof Error).toBe(true);
    expect(elapsed).toBeLessThan(300);
    if (error instanceof Error) {
      expect(error.message.toLowerCase()).toMatch(/abort|timed out/);
    }
  });

  test("a timeout is retried and the retry can succeed", async () => {
    mock.queue([{ status: 200, body: {}, delayMs: 400 }, ok({ name: GW })]);
    const result: unknown = await makeClient({ timeoutMs: 25, maxRetries: 1 }).virtualNetworkGatewaysGet(PARAMS);
    expect(result).toEqual({ name: GW });
    expect(mock.count()).toBe(2);
  });

  test("the caller AbortSignal stops the request", async () => {
    mock.queue([{ status: 200, body: {}, delayMs: 400 }]);
    const controller = new AbortController();
    const pending = makeClient({ timeoutMs: 5_000 }).virtualNetworkGatewaysGet(PARAMS, {
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 becomes an ApiError", async () => {
    mock.queue([malformed()]);
    const error = await caught(
      makeClient().virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON on an error status keeps the raw text body", async () => {
    mock.queue([{ status: 400, raw: "<html>oops" }]);
    const error = await caught(
      makeClient().virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>oops");
    }
  });

  test("an empty 204 resolves to undefined for a delete", async () => {
    mock.queue([noContent()]);
    await expect(
      makeClient().localNetworkGatewaysDelete({
        subscriptionId: SUB,
        resourceGroupName: RG,
        localNetworkGatewayName: "lgw",
      })
    ).resolves.toBeUndefined();
    expect(mock.hits[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined", async () => {
    mock.queue([{ status: 200 }]);
    await expect(
      makeClient().virtualNetworkGatewaysList({ subscriptionId: SUB, resourceGroupName: RG })
    ).resolves.toBeUndefined();
  });

  test("an empty body on a retryable status is retried", async () => {
    mock.queue([{ status: 503 }, ok({ value: [] })]);
    const result = await makeClient({ maxRetries: 1 }).virtualNetworkGatewaysList({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result).toEqual({ value: [] });
    expect(mock.count()).toBe(2);
  });
});
