import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { startMockServer } from "./mock-server";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RG = "demo_resource_group";
const CLUSTER = "demo_cluster";
const JOB = "demo_job";

const server = startMockServer();

afterAll(() => {
  server.stop();
});

beforeEach(() => {
  server.reset();
});

const clusterParams = { subscriptionId: SUB_ID, resourceGroupName: RG, clusterName: CLUSTER };
const jobParams = { subscriptionId: SUB_ID, resourceGroupName: RG, jobName: JOB };

const fastClient = (overrides: ConstructorParameters<typeof OrchidClient>[0] = {}): OrchidClient =>
  new OrchidClient({
    baseUrl: server.baseUrl,
    baseDelayMs: 1,
    maxDelayMs: 20,
    timeoutMs: 40,
    maxRetries: 2,
    ...overrides,
  });

describe("429 rate limiting", () => {
  test("retries after the Retry-After delay and then succeeds", async () => {
    server.setScript([
      { kind: "status", status: 429, retryAfter: "0" },
      { kind: "status", status: 429, retryAfter: "0" },
      { kind: "ok", body: { name: CLUSTER } },
    ]);
    const client = fastClient();
    const cluster = await client.clustersGet(clusterParams);
    expect(cluster.name).toBe(CLUSTER);
    expect(server.hits).toHaveLength(3);
  });

  test("throws ApiError with status 429 once retries are exhausted", async () => {
    server.setScript([
      { kind: "status", status: 429, retryAfter: "0", body: { code: "TooManyRequests" } },
      { kind: "status", status: 429, retryAfter: "0", body: { code: "TooManyRequests" } },
      { kind: "status", status: 429, retryAfter: "0", body: { code: "TooManyRequests" } },
    ]);
    const error = await fastClient().operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(server.hits).toHaveLength(3);
  });

  test("caps a hostile Retry-After header at maxDelayMs", async () => {
    server.setScript([
      { kind: "status", status: 429, retryAfter: "3600" },
      { kind: "ok", body: { value: [] } },
    ]);
    const started = Date.now();
    await fastClient({ maxDelayMs: 20 }).operationsList();
    expect(Date.now() - started).toBeLessThan(2000);
    expect(server.hits).toHaveLength(2);
  });

  test("accepts an HTTP-date Retry-After value in the past", async () => {
    server.setScript([
      { kind: "status", status: 429, retryAfter: new Date(Date.now() - 60_000).toUTCString() },
      { kind: "ok", body: { value: [{ name: "op" }] } },
    ]);
    const result = await fastClient().operationsList();
    expect(result.value).toHaveLength(1);
  });

  test("does not retry a 400 client error", async () => {
    server.setScript([{ kind: "status", status: 400, body: { code: "BadRequest" } }]);
    const error = await fastClient().jobsGet(jobParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
    }
    expect(server.hits).toHaveLength(1);
  });
});

describe("transient 5xx outages", () => {
  test("retries a 502 and recovers", async () => {
    server.setScript([{ kind: "status", status: 502 }, { kind: "ok", body: { value: [] } }]);
    const result = await fastClient().clustersList(SUB_ID);
    expect(result.value).toEqual([]);
    expect(server.hits).toHaveLength(2);
  });

  test("retries consecutive 503 responses up to maxRetries", async () => {
    server.setScript([
      { kind: "status", status: 503 },
      { kind: "status", status: 503 },
      { kind: "ok", body: { value: [] } },
    ]);
    await fastClient().fileServersList(SUB_ID);
    expect(server.hits).toHaveLength(3);
  });

  test("surfaces a 504 after the retry budget is spent", async () => {
    server.setScript([
      { kind: "status", status: 504 },
      { kind: "status", status: 504 },
      { kind: "status", status: 504 },
    ]);
    const error = await fastClient().jobsList(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
  });

  test("does not retry a non-transient 501", async () => {
    server.setScript([{ kind: "status", status: 501 }]);
    await fastClient().jobsList(SUB_ID).catch(() => undefined);
    expect(server.hits).toHaveLength(1);
  });

  test("retries network failures thrown by fetch", async () => {
    let calls = 0;
    const client = fastClient({
      fetch: async () => {
        calls += 1;
        if (calls === 1) {
          throw new TypeError("network down");
        }
        return new Response(JSON.stringify({ value: [] }), { status: 200 });
      },
    });
    const result = await client.operationsList();
    expect(result.value).toEqual([]);
    expect(calls).toBe(2);
  });

  test("rethrows the network error when retries are exhausted", async () => {
    let calls = 0;
    const client = fastClient({
      maxRetries: 1,
      fetch: async () => {
        calls += 1;
        throw new TypeError("network down");
      },
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof TypeError).toBe(true);
    expect(calls).toBe(2);
  });
});

describe("AbortController timeouts", () => {
  test("aborts a hanging request and reports a timeout", async () => {
    server.setScript([{ kind: "hang" }, { kind: "hang" }, { kind: "hang" }]);
    const error = await fastClient({ timeoutMs: 25 }).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(0);
      expect(error.message).toContain("timed out");
    }
    expect(server.hits).toHaveLength(3);
  });

  test("recovers when a hang is followed by a healthy response", async () => {
    server.setScript([{ kind: "hang" }, { kind: "ok", body: { value: [{ name: "op" }] } }]);
    const result = await fastClient({ timeoutMs: 25 }).operationsList();
    expect(result.value).toHaveLength(1);
  });

  test("forwards a caller abort signal and stops retrying", async () => {
    server.setScript([{ kind: "hang" }]);
    const controller = new AbortController();
    const pending = fastClient({ timeoutMs: 5_000 }).operationsList({ signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("aborted");
    }
    expect(server.hits).toHaveLength(1);
  });

  test("rejects immediately when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const error = await fastClient().operationsList({ signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.hits).toHaveLength(0);
  });
});

describe("malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    server.setScript([{ kind: "malformed" }]);
    const error = await fastClient({ maxRetries: 0 }).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("keeps raw text bodies for malformed error responses", async () => {
    server.setScript([{ kind: "malformed", status: 500 }]);
    const error = await fastClient({ maxRetries: 0 }).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("{not-json");
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    server.setScript([{ kind: "empty" }]);
    const result = await fastClient().clustersDelete(clusterParams);
    expect(result).toBeUndefined();
  });

  test("returns undefined for an empty 200 response", async () => {
    server.setScript([{ kind: "empty" }]);
    const result = await fastClient().jobsTerminate(jobParams);
    expect(result).toBeUndefined();
  });
});

describe("request hardening", () => {
  test("encodes path parameters instead of letting them escape", async () => {
    server.setScript([{ kind: "ok", body: { name: CLUSTER } }]);
    const client = fastClient();
    await client.clustersGet({ ...clusterParams, clusterName: "cluster with space" });
    expect(server.hits[0]?.pathname.endsWith("/clusters/cluster%20with%20space")).toBe(true);
  });

  test("rejects traversal, missing parameters and non-http origins", () => {
    const client = fastClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../x" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const client = fastClient({ headers: { "X-Bad": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
    expect(server.hits).toHaveLength(0);
  });

  test("rejects CRLF injection in a static bearer token", async () => {
    const client = fastClient({ accessToken: "abc\r\nX-Evil: 1" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});
