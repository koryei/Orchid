import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions } from "../src/client";
import { startChaosServer, type ChaosServer } from "./chaos-server";

const SUB = "sub-123";
const RG = "rg-one";
const NS = "ns-one";
const params = { subscriptionId: SUB, resourceGroupName: RG, namespaceName: NS };

let srv: ChaosServer;

beforeEach(() => {
  srv = startChaosServer();
});

afterEach(() => {
  srv.stop();
});

function client(overrides: ClientOptions = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: srv.baseUrl,
    subscriptionId: SUB,
    baseDelayMs: 1,
    maxRetries: 2,
    ...overrides,
  });
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After, replays the request and then succeeds", async () => {
    srv.script([
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0.05" } },
    ]);
    const started = Date.now();
    const result = await client({ baseDelayMs: 1 }).namespacesList(params);
    const elapsed = Date.now() - started;
    expect(result).toEqual({ value: [] });
    expect(srv.requests).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("caps an absurd Retry-After instead of sleeping for it", async () => {
    srv.script([{ kind: "json", status: 429, body: {}, headers: { "Retry-After": "3600" } }]);
    const started = Date.now();
    await client({ maxRetries: 1 }).namespacesList(params);
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(srv.requests).toHaveLength(2);
  });

  test("gives up after maxRetries 429s and surfaces the last status", async () => {
    srv.fallback({ kind: "json", status: 429, body: { code: "TooManyRequests" } });
    const error = await client({ maxRetries: 2 })
      .namespacesList(params)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(srv.requests).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} and recovers`, async () => {
      srv.script([{ kind: "json", status, body: { code: "Unavailable" } }]);
      await expect(client().notificationHubsList(params)).resolves.toEqual({ value: [] });
      expect(srv.requests).toHaveLength(2);
    });
  }

  test("does not retry a 500 and reports it once", async () => {
    srv.fallback({ kind: "json", status: 500, body: { code: "InternalError" } });
    const error = await client().namespacesGet(params).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.message).toContain("HTTP 500");
    }
    expect(srv.requests).toHaveLength(1);
  });

  test("retries a network failure and then succeeds", async () => {
    let calls = 0;
    const flaky = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError("connection reset");
      }
      return fetch(input, init);
    };
    await expect(client({ fetch: flaky }).operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toBe(2);
  });

  test("rethrows the network failure once retries are exhausted", async () => {
    const dead = async (): Promise<Response> => {
      throw new TypeError("connection reset");
    };
    const error = await client({ fetch: dead, maxRetries: 1 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("connection reset");
    }
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    srv.script([{ kind: "text", status: 200, body: "{not-json" }]);
    const error = await client({ maxRetries: 0 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON response");
    }
  });

  test("keeps a malformed error body as text on an ApiError", async () => {
    srv.script([{ kind: "text", status: 500, body: "upstream exploded" }]);
    const error = await client({ maxRetries: 0 })
      .operationsList()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
      expect(error.message).toContain("upstream exploded");
    }
  });

  test("resolves an empty 204 to undefined", async () => {
    srv.script([{ kind: "empty", status: 204 }]);
    await expect(client().namespacesDelete(params)).resolves.toBeUndefined();
    expect(srv.requests[0]?.method).toBe("DELETE");
  });

  test("resolves an empty 202 body to undefined", async () => {
    srv.script([{ kind: "empty", status: 202 }]);
    await expect(
      client().notificationHubsDelete({ ...params, notificationHubName: "hub" })
    ).resolves.toBeUndefined();
  });

  test("sends api-version on every retried attempt", async () => {
    srv.script([{ kind: "json", status: 503, body: {} }]);
    await client().namespacesList(params);
    expect(srv.requests).toHaveLength(2);
    for (const request of srv.requests) {
      expect(request.apiVersion).toBe("2017-04-01");
    }
  });
});

describe("chaos: aborts and timeouts", () => {
  test("a per-attempt timeout aborts a hanging request", async () => {
    srv.script([{ kind: "hang", ms: 400 }]);
    const started = Date.now();
    const error = await client({ timeoutMs: 40, maxRetries: 0 })
      .namespacesList(params)
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(350);
    expect(srv.requests).toHaveLength(1);
  });

  test("an already-aborted caller signal stops the request before any retry", async () => {
    let calls = 0;
    const counting = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls += 1;
      if (init?.signal?.aborted === true) {
        throw new DOMException("The operation was aborted.", "AbortError");
      }
      return fetch(input, init);
    };
    const controller = new AbortController();
    controller.abort();
    await expect(
      client({ fetch: counting, maxRetries: 3 }).operationsList({ signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(calls).toBeLessThanOrEqual(1);
  });

  test("aborting mid-flight does not retry the request", async () => {
    let calls = 0;
    const controller = new AbortController();
    const hanging = (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted.", "AbortError"));
        });
        controller.abort();
      });
    };
    await expect(
      client({ fetch: hanging, maxRetries: 3 }).operationsList({ signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(calls).toBe(1);
  });
});
