import { describe, expect, test } from "bun:test";
import { ApiError, RequestTimeoutError, StorageSyncClient, createClient } from "../src/client";
import {
  CLOUD_ENDPOINT,
  RESOURCE_GROUP,
  SERVER_ENDPOINT,
  SERVICE_NAME,
  SUBSCRIPTION,
  SYNC_GROUP,
  WORKFLOW_ID,
  json,
  mockFetch,
  recordSleep,
  scriptedFetch,
} from "./helpers";

describe("chaos: 429 rate limiting with Retry-After backoff", () => {
  test("honours numeric Retry-After seconds between attempts", async () => {
    const calls: number[] = [];
    const recorder = recordSleep();
    const { fetch, calls: sent } = scriptedFetch([
      { status: 429, body: { message: "slow down" }, headers: { "Retry-After": "2" } },
      { status: 429, body: { message: "still slow" }, headers: { "Retry-After": "3" } },
      { body: { value: [{ name: "op" }] } },
    ]);
    const client = new StorageSyncClient({
      fetch,
      maxRetries: 2,
      sleep: (ms) => {
        calls.push(ms);
        return recorder.sleep(ms);
      },
    });
    const result = await client.listOperations();
    expect(result).toEqual({ value: [{ name: "op" }] });
    expect(calls).toEqual([2000, 2000]);
    expect(sent).toHaveLength(3);
  });

  test("caps Retry-After at maxRetryDelayMs and falls back to exponential backoff", async () => {
    const recorder = recordSleep();
    const { fetch } = scriptedFetch([
      { status: 429, headers: { "Retry-After": "3600" } },
      { status: 429 },
      { body: { value: [] } },
    ]);
    const client = new StorageSyncClient({
      fetch,
      maxRetries: 2,
      baseDelayMs: 25,
      maxRetryDelayMs: 200,
      sleep: recorder.sleep,
    });
    await client.listOperations();
    expect(recorder.delays).toEqual([200, 50]);
  });

  test("parses an HTTP-date Retry-After header", async () => {
    const recorder = recordSleep();
    const at = new Date(Date.now() + 1_000).toUTCString();
    const { fetch } = scriptedFetch([
      { status: 429, headers: { "Retry-After": at } },
      { body: { value: [] } },
    ]);
    const client = new StorageSyncClient({ fetch, maxRetries: 1, maxRetryDelayMs: 5_000, sleep: recorder.sleep });
    await client.listOperations();
    expect(recorder.delays).toHaveLength(1);
    expect(recorder.delays[0]).toBeGreaterThan(0);
    expect(recorder.delays[0]).toBeLessThanOrEqual(5_000);
  });

  test("gives up after maxRetries and surfaces the 429 ApiError", async () => {
    const recorder = recordSleep();
    const { fetch, calls } = scriptedFetch([{ status: 429, body: { message: "quota" }, headers: { "Retry-After": "1" } }]);
    const client = new StorageSyncClient({ fetch, maxRetries: 2, sleep: recorder.sleep });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "quota" });
    }
    expect(calls).toHaveLength(3);
    expect(recorder.delays).toEqual([1000, 1000]);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} then succeeds`, async () => {
      const recorder = recordSleep();
      const { fetch, calls } = scriptedFetch([{ status }, { body: { value: [{ name: "recovered" }] } }]);
      const client = new StorageSyncClient({ fetch, maxRetries: 1, baseDelayMs: 1, sleep: recorder.sleep });
      const result = await client.listOperations();
      expect(result).toEqual({ value: [{ name: "recovered" }] });
      expect(calls).toHaveLength(2);
      expect(recorder.delays).toEqual([1]);
    });
  }

  test("recovers from a 502/503/504 storm exactly at the retry budget", async () => {
    const recorder = recordSleep();
    const { fetch, calls } = scriptedFetch([{ status: 502 }, { status: 503 }, { status: 504 }, { body: { name: "ok" } }]);
    const client = new StorageSyncClient({
      fetch,
      maxRetries: 3,
      baseDelayMs: 5,
      maxRetryDelayMs: 100,
      sleep: recorder.sleep,
    });
    await expect(client.getStorageSyncService(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME)).resolves.toEqual({
      name: "ok",
    });
    expect(calls).toHaveLength(4);
    expect(recorder.delays).toEqual([5, 10, 20]);
  });

  test("does not retry a non-transient 400", async () => {
    const recorder = recordSleep();
    const { fetch, calls } = scriptedFetch([{ status: 400, body: { message: "bad request" } }]);
    const client = new StorageSyncClient({ fetch, maxRetries: 3, sleep: recorder.sleep });
    await expect(client.listOperations()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
    expect(recorder.delays).toHaveLength(0);
  });

  test("exhausted 503 keeps the parsed error body", async () => {
    const recorder = recordSleep();
    const { fetch, calls } = scriptedFetch([{ status: 503, body: { code: "ServiceUnavailable" } }]);
    const client = new StorageSyncClient({ fetch, maxRetries: 1, sleep: recorder.sleep });
    const error = await client.listRegisteredServers(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("AbortController timeout aborts a hanging request and reports RequestTimeoutError", async () => {
    const recorder = recordSleep();
    const { fetch, calls } = scriptedFetch([{ hang: true }]);
    const client = new StorageSyncClient({ fetch, timeoutMs: 5, maxRetries: 0, sleep: recorder.sleep });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof RequestTimeoutError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("retries a timed-out attempt and succeeds on the next one", async () => {
    const recorder = recordSleep();
    const { fetch, calls } = scriptedFetch([{ hang: true }, { body: { value: [] } }]);
    const client = new StorageSyncClient({
      fetch,
      timeoutMs: 5,
      maxRetries: 1,
      baseDelayMs: 1,
      sleep: recorder.sleep,
    });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("a caller AbortSignal cancels immediately without retrying", async () => {
    const { fetch, calls } = scriptedFetch([{ hang: true }]);
    const client = createClient({ fetch, timeoutMs: 30_000, maxRetries: 3 });
    const controller = new AbortController();
    const pending = client.listOperations({ signal: controller.signal });
    setTimeout(() => controller.abort(new Error("user cancelled")), 1);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) expect(error.message).toBe("user cancelled");
    expect(calls).toHaveLength(1);
  });

  test("a pre-aborted signal never issues a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const controller = new AbortController();
    controller.abort();
    await expect(
      client.getSyncGroup(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, SYNC_GROUP, { signal: controller.signal })
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 raises a Malformed JSON ApiError", async () => {
    const { fetch } = scriptedFetch([{ status: 200, text: "{\"value\": [" }]);
    const client = createClient({ fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{\"value\": [");
    }
  });

  test("malformed JSON on an error status is kept as raw text", async () => {
    const { fetch } = scriptedFetch([{ status: 500, text: "<html>boom</html>" }]);
    const client = createClient({ fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("empty 204 responses decode to no payload", async () => {
    const { fetch, calls } = scriptedFetch([{ status: 204 }]);
    const client = createClient({ fetch });
    await expect(client.deleteSyncGroup(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, SYNC_GROUP)).resolves.toBeUndefined();
    await expect(
      client.deleteCloudEndpoint(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, SYNC_GROUP, CLOUD_ENDPOINT)
    ).resolves.toEqual({ kind: "completed", status: 204, value: undefined });
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("202 accepted responses expose long-running headers", async () => {
    const { fetch } = scriptedFetch([
      {
        status: 202,
        headers: {
          Location: `https://management.azure.com/workflows/${WORKFLOW_ID}/operationresults/1`,
          "Azure-AsyncOperation": `https://management.azure.com/workflows/${WORKFLOW_ID}/operations/1`,
          "Retry-After": "7",
        },
      },
    ]);
    const client = createClient({ fetch });
    const result = await client.recallServerEndpoint(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      SERVICE_NAME,
      SYNC_GROUP,
      SERVER_ENDPOINT
    );
    expect(result.kind).toBe("accepted");
    if (result.kind === "accepted") {
      expect(result.retryAfter).toBe("7");
      expect(result.location?.endsWith("/operationresults/1")).toBe(true);
      expect(result.azureAsyncOperation?.endsWith("/operations/1")).toBe(true);
    }
  });

  test("hostile nested JSON beyond the depth cap is rejected", async () => {
    const deep = `${"[".repeat(80)}${"]".repeat(80)}`;
    const { fetch } = scriptedFetch([{ status: 200, text: deep }]);
    const client = createClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("JSON nesting depth exceeded");
  });

  test("oversized responses are rejected before parsing", async () => {
    const { fetch } = scriptedFetch([{ status: 200, body: { value: "a".repeat(500) } }]);
    const client = createClient({ fetch, maxResponseChars: 50 });
    await expect(client.listOperations()).rejects.toThrow("Response body exceeds maximum allowed size");
  });
});
