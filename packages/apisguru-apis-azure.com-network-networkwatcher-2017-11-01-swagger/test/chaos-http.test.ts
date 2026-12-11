/**
 * Stateful chaos mock HTTP tests: rate limiting with `Retry-After`, transient
 * 5xx outages, timeouts, malformed payloads, empty 204 bodies and transport
 * failures, each driven by a local server whose behaviour changes per request.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike, type NetworkWatcher } from "../src/client";
import { delay, elapsedSince, json, startMock, type MockHandle } from "./mock-server";

const WATCHER: NetworkWatcher = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkWatchers/nw1",
  location: "eastus",
  name: "nw1",
  properties: { provisioningState: "Succeeded" },
};

const PARAMS = { subscriptionId: "subid", resourceGroupName: "rg1", networkWatcherName: "nw1" };

interface Tuning {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

let handle: MockHandle | undefined;

afterEach(() => {
  handle?.stop();
  handle = undefined;
});

function client(baseUrl: string, tuning: Tuning = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    maxRetries: tuning.maxRetries ?? 3,
    baseDelayMs: tuning.baseDelayMs ?? 1,
    timeoutMs: tuning.timeoutMs ?? 5_000,
  });
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("waits for the Retry-After delay and then succeeds", async () => {
    handle = startMock((request) =>
      request.index === 0 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(WATCHER)
    );
    const started = performance.now();
    const result = await client(handle.baseUrl).networkWatchersGet(PARAMS);
    expect(result.name).toBe("nw1");
    expect(handle.requests).toHaveLength(2);
    expect(elapsedSince(started)).toBeGreaterThanOrEqual(900);
  });

  test("caps an absurd Retry-After instead of sleeping for hours", async () => {
    handle = startMock((request) =>
      request.index === 0 ? json({}, 429, { "Retry-After": "86400" }) : json(WATCHER)
    );
    const started = performance.now();
    await client(handle.baseUrl).networkWatchersGet(PARAMS);
    expect(handle.requests).toHaveLength(2);
    expect(elapsedSince(started)).toBeLessThan(4_000);
  });

  test("surfaces the 429 ApiError body once retries are exhausted", async () => {
    handle = startMock(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const error = await client(handle.baseUrl, { maxRetries: 2 })
      .networkWatchersListAll({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
    expect(handle.requests).toHaveLength(3);
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
  });

  test("falls back to backoff when Retry-After is absent", async () => {
    handle = startMock((request) => (request.index === 0 ? json({}, 429) : json(WATCHER)));
    await client(handle.baseUrl).networkWatchersGet(PARAMS);
    expect(handle.requests).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`recovers from a single ${status} response`, async () => {
      handle = startMock((request) => (request.index === 0 ? json({ code: status }, status) : json(WATCHER)));
      const result = await client(handle.baseUrl).networkWatchersGet(PARAMS);
      expect(result.name).toBe("nw1");
      expect(handle.requests).toHaveLength(2);
    });
  }

  test("rides out a 502 -> 503 -> 504 -> 200 cascade", async () => {
    const sequence = [502, 503, 504];
    handle = startMock((request) => {
      const status = sequence[request.index];
      return status === undefined ? json(WATCHER) : json({ code: status }, status);
    });
    const result = await client(handle.baseUrl, { maxRetries: 4 }).networkWatchersGet(PARAMS);
    expect(result.name).toBe("nw1");
    expect(handle.requests).toHaveLength(4);
  });

  test("gives up after the retry budget and reports the last status", async () => {
    handle = startMock(() => json({ code: "Unavailable" }, 503));
    const error = await client(handle.baseUrl, { maxRetries: 1 })
      .networkWatchersGet(PARAMS)
      .catch((err: unknown) => err);
    expect(handle.requests).toHaveLength(2);
    expect(error instanceof ApiError ? error.status : 0).toBe(503);
  });

  test("does not retry a permanent 404", async () => {
    handle = startMock(() => json({ code: "NotFound" }, 404));
    await client(handle.baseUrl, { maxRetries: 3 }).networkWatchersGet(PARAMS).catch(() => undefined);
    expect(handle.requests).toHaveLength(1);
  });

  test("retries a transport failure and then succeeds", async () => {
    handle = startMock(() => json(WATCHER));
    const inner: FetchLike = async (input, init) => {
      const response = await fetch(input, init);
      return response;
    };
    let calls = 0;
    const flaky: FetchLike = async (input, init) => {
      calls += 1;
      if (calls === 1) {
        throw new Error("socket hang up");
      }
      return inner(input, init);
    };
    const result = await new OrchidClient({
      baseUrl: handle.baseUrl,
      fetch: flaky,
      maxRetries: 2,
      baseDelayMs: 1,
    }).networkWatchersGet(PARAMS);
    expect(result.name).toBe("nw1");
    expect(calls).toBe(2);
    expect(handle.requests).toHaveLength(1);
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("aborts a hanging response after timeoutMs", async () => {
    handle = startMock(async () => {
      await delay(2_000);
      return json(WATCHER);
    });
    const started = performance.now();
    const error = await client(handle.baseUrl, { timeoutMs: 100, maxRetries: 0 })
      .networkWatchersGet(PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(elapsedSince(started)).toBeLessThan(1_500);
  });

  test("retries after a timeout when retries remain", async () => {
    handle = startMock(async (request) => {
      if (request.index === 0) {
        await delay(500);
      }
      return json(WATCHER);
    });
    const result = await client(handle.baseUrl, { timeoutMs: 80, maxRetries: 2 }).networkWatchersGet(PARAMS);
    expect(result.name).toBe("nw1");
    expect(handle.requests.length).toBeGreaterThanOrEqual(2);
  });

  test("a caller abort rejects the in-flight attempt promptly", async () => {
    handle = startMock(async () => {
      await delay(2_000);
      return json(WATCHER);
    });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 40);
    const started = performance.now();
    const error = await client(handle.baseUrl, { maxRetries: 0 })
      .networkWatchersGet(PARAMS, { signal: controller.signal })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(elapsedSince(started)).toBeLessThan(1_500);
    expect(handle.requests).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    handle = startMock(() => new Response('{"value": [', { status: 200 }));
    const error = await client(handle.baseUrl, { maxRetries: 0 })
      .networkWatchersListAll({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError ? error.message : "").toContain("Malformed JSON");
  });

  test("keeps the raw text body of a malformed error response", async () => {
    handle = startMock(() => new Response("<html>bad gateway</html>", { status: 400 }));
    const error = await client(handle.baseUrl, { maxRetries: 0 })
      .networkWatchersGet(PARAMS)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError ? error.body : undefined).toBe("<html>bad gateway</html>");
  });

  test("treats an empty 204 as undefined for a delete", async () => {
    handle = startMock(() => new Response(null, { status: 204 }));
    const result = await client(handle.baseUrl).networkWatchersDelete(PARAMS);
    expect(result).toBeUndefined();
    expect(handle.requests[0]?.method).toBe("DELETE");
  });

  test("treats an empty 200 body as undefined", async () => {
    handle = startMock(() => new Response(null, { status: 200 }));
    const result = await client(handle.baseUrl).connectionMonitorsStart({
      ...PARAMS,
      connectionMonitorName: "cm1",
    });
    expect(result).toBeUndefined();
  });

  test("passes a non-object JSON scalar through untouched", async () => {
    handle = startMock(() => new Response("42", { status: 200 }));
    const result = await client(handle.baseUrl).networkWatchersGet(PARAMS);
    expect(result as unknown).toBe(42);
  });

  test("sends the request body and method to the server", async () => {
    handle = startMock(() => json(WATCHER, 201));
    await client(handle.baseUrl).networkWatchersCreateOrUpdate(PARAMS, { location: "eastus" });
    expect(handle.requests[0]?.method).toBe("PUT");
    expect(JSON.parse(handle.requests[0]?.body ?? "{}")).toEqual({ location: "eastus" });
    expect(handle.requests[0]?.url.searchParams.get("api-version")).toBe("2017-11-01");
  });
});
