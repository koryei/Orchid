import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { ENVIRONMENT, ENV_NAME, RESOURCE_GROUP, SUB_ID } from "./fixtures";
import { createChaosServer } from "./chaos-mock";

const ENV_PARAMS = { resourceGroupName: RESOURCE_GROUP, environmentName: ENV_NAME } as const;

function elapsedSince(start: number): number {
  return performance.now() - start;
}

describe("chaos: rate limiting", () => {
  test("429 with Retry-After waits before the retry and then succeeds", async () => {
    const server = createChaosServer([
      { kind: "json", body: { error: { code: "TooManyRequests" } }, status: 429, headers: { "Retry-After": "1" } },
      { kind: "json", body: ENVIRONMENT },
    ]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    const started = performance.now();
    await expect(client.environmentsGet(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.calls).toHaveLength(2);
    expect(elapsedSince(started)).toBeGreaterThanOrEqual(900);
  });

  test("429 with a non-numeric Retry-After falls back to the exponential base delay", async () => {
    const server = createChaosServer([
      { kind: "json", body: {}, status: 429, headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" } },
      { kind: "json", body: ENVIRONMENT },
    ]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 5, maxRetries: 1 });
    const started = performance.now();
    await expect(client.environmentsGet(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.calls).toHaveLength(2);
    expect(elapsedSince(started)).toBeLessThan(900);
  });
});

describe("chaos: transient outages", () => {
  test("502 is retried and then succeeds", async () => {
    const server = createChaosServer([
      { kind: "json", body: { message: "bad gateway" }, status: 502 },
      { kind: "json", body: ENVIRONMENT },
    ]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.environmentsGet(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.calls).toHaveLength(2);
  });

  test("503 and 504 are retried in order until the plan succeeds", async () => {
    const server = createChaosServer([
      { kind: "json", body: {}, status: 503 },
      { kind: "json", body: {}, status: 504 },
      { kind: "json", body: ENVIRONMENT },
    ]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.environmentsGet(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.calls).toHaveLength(3);
  });

  test("500 is retried like the other transient statuses", async () => {
    const server = createChaosServer([
      { kind: "json", body: {}, status: 500 },
      { kind: "json", body: ENVIRONMENT },
    ]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.environmentsGet(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.calls).toHaveLength(2);
  });

  test("retries stop at maxRetries and surface the last ApiError", async () => {
    const server = createChaosServer([{ kind: "json", body: { error: { code: "Unavailable" } }, status: 503 }]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.environmentsGet(ENV_PARAMS).catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(server.calls).toHaveLength(3);
  });

  test("network failures are retried", async () => {
    const server = createChaosServer([{ kind: "network" }, { kind: "json", body: ENVIRONMENT }]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.environmentsGet(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.calls).toHaveLength(2);
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const server = createChaosServer([{ kind: "hang" }]);
    const client = new OrchidClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      timeoutMs: 20,
      maxRetries: 0,
    });
    const error = await client.environmentsGet(ENV_PARAMS).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
    expect(server.calls).toHaveLength(1);
  });

  test("a timed out attempt is retried and the next attempt can succeed", async () => {
    const server = createChaosServer([{ kind: "hang" }, { kind: "hang" }, { kind: "json", body: ENVIRONMENT }]);
    const client = new OrchidClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      timeoutMs: 20,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.environmentsGet(ENV_PARAMS)).resolves.toEqual(ENVIRONMENT);
    expect(server.calls).toHaveLength(3);
  });

  test("aborting the caller signal rejects a hanging request", async () => {
    const server = createChaosServer([{ kind: "hang" }]);
    const controller = new AbortController();
    const client = new OrchidClient({
      fetch: server.fetch,
      subscriptionId: SUB_ID,
      timeoutMs: 5_000,
      maxRetries: 0,
    });
    setTimeout(() => controller.abort(), 5);
    const error = await client
      .environmentsGet(ENV_PARAMS, { signal: controller.signal })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
    expect(server.calls).toHaveLength(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response surfaces ApiError without a retry", async () => {
    const server = createChaosServer([{ kind: "raw", text: "{not-json", status: 200 }]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.status).toBe(200);
    }
    expect(server.calls).toHaveLength(1);
  });

  test("malformed JSON on a 503 keeps the redacted text body in the ApiError", async () => {
    const server = createChaosServer([{ kind: "raw", text: "<html>upstream down</html>", status: 503 }]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.operationsList().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("<html>upstream down</html>");
    }
    expect(server.calls).toHaveLength(2);
  });

  test("empty 204 responses resolve to undefined for DELETE", async () => {
    const server = createChaosServer([{ kind: "empty", status: 204 }]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.environmentsDelete(ENV_PARAMS)).resolves.toBeUndefined();
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined", async () => {
    const server = createChaosServer([{ kind: "raw", text: "", status: 200 }]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.operationsList()).resolves.toBeUndefined();
  });
});

describe("chaos: query parameters", () => {
  test("per-call apiVersion and expand override the client defaults", async () => {
    const server = createChaosServer([{ kind: "json", body: ENVIRONMENT }, { kind: "json", body: { value: [] } }]);
    const client = new OrchidClient({ fetch: server.fetch, subscriptionId: SUB_ID, apiVersion: "2017-11-15" });
    await client.environmentsGet(ENV_PARAMS, { apiVersion: "2021-01-01", expand: "status" });
    await client.operationsList();
    expect(server.calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01");
    expect(server.calls[0]?.url.searchParams.get("$expand")).toBe("status");
    expect(server.calls[1]?.url.searchParams.get("api-version")).toBe("2017-11-15");
    expect(server.calls[1]?.url.searchParams.has("$expand")).toBe(false);
  });
});
