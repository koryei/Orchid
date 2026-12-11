import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, createClient } from "../src/client";
import {
  IP_RULE,
  NAMESPACE,
  RESOURCE_GROUP,
  SUBSCRIPTION,
  captureError,
  emptyResponse,
  jsonResponse,
  sleep,
  startMockServer,
  type MockServer,
} from "./chaos-helper";

let server: MockServer | undefined;

afterEach(() => {
  server?.stop();
  server = undefined;
});

function client(baseUrl: string, extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}) {
  return createClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, ...extra });
}

describe("chaos: 429 rate limiting with Retry-After backoff", () => {
  test("retries after 429 with a numeric Retry-After and then succeeds", async () => {
    server = startMockServer((_request, count) =>
      count === 1
        ? jsonResponse({ message: "throttled" }, 429, { "Retry-After": "0" })
        : jsonResponse({ value: [{ name: NAMESPACE }] })
    );
    const started = Date.now();
    const result = await client(server.baseUrl).namespacesList(SUBSCRIPTION);
    expect(result).toEqual({ value: [{ name: NAMESPACE }] });
    expect(server.requests).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("honours a one-second Retry-After by waiting before the retry", async () => {
    server = startMockServer((_request, count) =>
      count === 1
        ? jsonResponse({ message: "throttled" }, 429, { "Retry-After": "1" })
        : jsonResponse({ value: [] })
    );
    const started = Date.now();
    await client(server.baseUrl).operationsList();
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(server.requests).toHaveLength(2);
  });

  test("caps an absurd Retry-After instead of sleeping for it", async () => {
    server = startMockServer((_request, count) =>
      count === 1
        ? jsonResponse({ message: "throttled" }, 429, { "Retry-After": "3600" })
        : jsonResponse({ value: [] })
    );
    const started = Date.now();
    await client(server.baseUrl).operationsList();
    expect(Date.now() - started).toBeLessThan(4_000);
    expect(server.requests).toHaveLength(2);
  });

  test("falls back to exponential backoff when Retry-After is non-numeric", async () => {
    const stamps: number[] = [];
    server = startMockServer((_request, count) => {
      stamps.push(Date.now());
      return count <= 2
        ? jsonResponse({ message: "throttled" }, 429, { "Retry-After": "soon" })
        : jsonResponse({ value: [] });
    });
    await client(server.baseUrl, { maxRetries: 3, baseDelayMs: 40 }).operationsList();
    expect(server.requests).toHaveLength(3);
    const firstGap = (stamps[1] ?? 0) - (stamps[0] ?? 0);
    const secondGap = (stamps[2] ?? 0) - (stamps[1] ?? 0);
    expect(firstGap).toBeGreaterThanOrEqual(30);
    expect(secondGap).toBeGreaterThan(firstGap);
  });

  test("surfaces a 429 ApiError once retries are exhausted", async () => {
    server = startMockServer(() => jsonResponse({ message: "still throttled" }, 429, { "Retry-After": "0" }));
    const error = await captureError(
      client(server.baseUrl).clustersGet(SUBSCRIPTION, RESOURCE_GROUP, "cluster-a")
    );
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(429);
    expect((error as ApiError).body).toEqual({ message: "still throttled" });
    expect(server.requests).toHaveLength(3);
  });
});

describe("chaos: 502/503/504 transient outage retries", () => {
  for (const status of [502, 503, 504]) {
    test(`recovers from a single ${status}`, async () => {
      server = startMockServer((_request, count) =>
        count === 1 ? jsonResponse({ message: "transient" }, status) : jsonResponse({ name: NAMESPACE })
      );
      const result = await client(server.baseUrl).namespacesGet(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE);
      expect(result).toEqual({ name: NAMESPACE });
      expect(server.requests).toHaveLength(2);
    });
  }

  test("gives up after the retry budget on a persistent 503", async () => {
    server = startMockServer(() => jsonResponse({ message: "unavailable" }, 503));
    const error = await captureError(
      client(server.baseUrl, { maxRetries: 2 }).namespacesGet(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE)
    );
    expect((error as ApiError).status).toBe(503);
    expect(server.requests).toHaveLength(3);
  });

  test("does not retry a non-retryable 404", async () => {
    server = startMockServer(() => jsonResponse({ message: "missing" }, 404));
    const error = await captureError(client(server.baseUrl).clustersGet(SUBSCRIPTION, RESOURCE_GROUP, "gone"));
    expect((error as ApiError).status).toBe(404);
    expect(server.requests).toHaveLength(1);
  });

  test("does not retry a non-retryable 400 with a body", async () => {
    server = startMockServer(() => jsonResponse({ message: "bad request" }, 400));
    const error = await captureError(
      client(server.baseUrl).namespacesCreateOrUpdateIpFilterRule(
        SUBSCRIPTION,
        RESOURCE_GROUP,
        NAMESPACE,
        IP_RULE,
        { properties: { action: "Accept" } }
      )
    );
    expect((error as ApiError).status).toBe(400);
    expect(server.requests).toHaveLength(1);
  });

  test("retries a network-level failure and then succeeds", async () => {
    let calls = 0;
    const flaky = createClient({
      fetch: async () => {
        calls += 1;
        if (calls === 1) {
          throw new TypeError("socket hang up");
        }
        return jsonResponse({ value: [] });
      },
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await expect(flaky.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request and reports a timeout", async () => {
    server = startMockServer(async () => {
      await sleep(5_000);
      return jsonResponse({ value: [] });
    });
    const started = Date.now();
    const error = await captureError(client(server.baseUrl, { timeoutMs: 60, maxRetries: 0 }).operationsList());
    expect(error.message).toContain("Request timed out after 60ms");
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("a timed-out attempt is terminal and is not retried", async () => {
    server = startMockServer(async () => {
      await sleep(5_000);
      return jsonResponse({ value: [] });
    });
    const error = await captureError(
      client(server.baseUrl, { timeoutMs: 60, maxRetries: 2 }).operationsList()
    );
    expect(error.message).toContain("Request timed out");
    expect(server.requests).toHaveLength(1);
  });

  test("propagates a caller AbortSignal", async () => {
    server = startMockServer(async () => {
      await sleep(5_000);
      return jsonResponse({ value: [] });
    });
    const controller = new AbortController();
    const pending = client(server.baseUrl, { timeoutMs: 5_000, maxRetries: 0 }).operationsList({
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 25);
    const error = await captureError(pending);
    expect(error.message).toContain("Request timed out");
  });
});

describe("chaos: response decoding edge cases", () => {
  test("rejects malformed JSON from a 200 response", async () => {
    server = startMockServer(() => new Response("{not-json", { status: 200 }));
    const error = await captureError(client(server.baseUrl).operationsList());
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toContain("Malformed JSON response");
  });

  test("keeps the raw text body of a malformed error response", async () => {
    server = startMockServer(() => new Response("<html>gateway</html>", { status: 500 }));
    const error = await captureError(client(server.baseUrl).operationsList());
    expect((error as ApiError).status).toBe(500);
    expect((error as ApiError).body).toBe("<html>gateway</html>");
    expect(error.message).toContain("<html>gateway</html>");
  });

  test("treats an empty 204 delete response as void", async () => {
    server = startMockServer(() => emptyResponse());
    const result = await client(server.baseUrl).namespacesDelete(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE);
    expect(result).toBeUndefined();
    expect(server.requests).toHaveLength(1);
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("treats an empty 200 body as undefined", async () => {
    server = startMockServer(() => new Response("", { status: 200 }));
    const result = await client(server.baseUrl).clustersDelete(SUBSCRIPTION, RESOURCE_GROUP, "cluster-a");
    expect(result).toBeUndefined();
  });

  test("returns the parsed JSON payload untouched", async () => {
    server = startMockServer(() => jsonResponse({ value: [{ name: IP_RULE }] }));
    const result = await client(server.baseUrl).namespacesListIpFilterRules(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      NAMESPACE
    );
    expect(result).toEqual({ value: [{ name: IP_RULE }] });
  });

  test("queries the api-version on every request", async () => {
    server = startMockServer(() => jsonResponse({ value: [] }));
    const custom = createClient({ baseUrl: server.baseUrl, apiVersion: "2018-01-01-preview" });
    await custom.operationsList();
    await custom.namespacesList(SUBSCRIPTION);
    expect(server.requests).toHaveLength(2);
    for (const recorded of server.requests) {
      expect(new URL(recorded.url).searchParams.get("api-version")).toBe("2018-01-01-preview");
    }
  });
});
