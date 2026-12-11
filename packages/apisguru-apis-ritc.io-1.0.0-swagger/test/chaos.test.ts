import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, RitcClient, type ClientOptions, type FetchLike } from "../src/client";
import { startChaosServer } from "./chaos-server";

const server = startChaosServer();

afterAll(() => {
  server.stop();
});

function makeClient(options: ClientOptions = {}): RitcClient {
  return new RitcClient({
    baseUrl: server.origin,
    timeoutMs: 1_000,
    maxRetries: 2,
    baseDelayMs: 1,
    ...options,
  });
}

function requestGap(index: number): number {
  const previous = server.requests[index - 1];
  const current = server.requests[index];
  if (previous === undefined || current === undefined) {
    throw new Error(`missing recorded request ${index}`);
  }
  return current.at - previous.at;
}

beforeEach(() => {
  server.reset();
});

describe("429 rate limiting", () => {
  test("retries after a 429 and then succeeds", async () => {
    server.script("/channels", [
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: [{ id: "c1" }] },
    ]);
    await expect(makeClient().listChannels()).resolves.toEqual([{ id: "c1" }]);
    expect(server.hits("/channels")).toBe(2);
  });

  test("honours the Retry-After header before retrying", async () => {
    server.script("/channels", [
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0.05" } },
      { kind: "json", status: 200, body: [] },
    ]);
    await makeClient({ baseDelayMs: 1 }).listChannels();
    expect(requestGap(1)).toBeGreaterThanOrEqual(35);
  });

  test("caps the Retry-After wait so a hostile header cannot stall the client", async () => {
    server.script("/channels", [
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "3600" } },
      { kind: "json", status: 200, body: [] },
    ]);
    const started = Date.now();
    await makeClient({ maxRetries: 1 }).listChannels();
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(server.hits("/channels")).toBe(2);
  });

  test("surfaces a 429 ApiError once retries are exhausted", async () => {
    server.script("/channels", [
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "0" } },
    ]);
    const error = await makeClient({ maxRetries: 2 }).listChannels().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(server.hits("/channels")).toBe(3);
  });

  test("ignores a date-shaped Retry-After header and falls back to backoff", async () => {
    server.script("/channels", [
      { kind: "json", status: 429, body: {}, headers: { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" } },
      { kind: "json", status: 200, body: [{ id: "c2" }] },
    ]);
    await expect(makeClient().listChannels()).resolves.toEqual([{ id: "c2" }]);
    expect(server.hits("/channels")).toBe(2);
  });
});

describe("transient 5xx outages", () => {
  test("recovers through a 502 -> 503 -> 504 sequence", async () => {
    server.script("/apps", [
      { kind: "json", status: 502, body: { message: "bad gateway" } },
      { kind: "json", status: 503, body: { message: "unavailable" } },
      { kind: "json", status: 504, body: { message: "gateway timeout" } },
      { kind: "json", status: 200, body: [{ id: "a1" }] },
    ]);
    await expect(makeClient({ maxRetries: 3 }).listApps()).resolves.toEqual([{ id: "a1" }]);
    expect(server.hits("/apps")).toBe(4);
  });

  test("stops retrying at maxRetries and reports the last status", async () => {
    server.script("/apps", [{ kind: "json", status: 503, body: { message: "down" } }]);
    const error = await makeClient({ maxRetries: 1 }).listApps().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(server.hits("/apps")).toBe(2);
  });

  test("does not retry a plain 500", async () => {
    server.script("/apps", [{ kind: "json", status: 500, body: { message: "boom" } }]);
    await expect(makeClient({ maxRetries: 3 }).listApps()).rejects.toThrow("HTTP 500");
    expect(server.hits("/apps")).toBe(1);
  });

  test("a 503 followed by a 429 still ends in success", async () => {
    server.script("/rules", [
      { kind: "json", status: 503, body: { message: "down" } },
      { kind: "json", status: 429, body: { message: "slow" }, headers: { "Retry-After": "0" } },
      { kind: "json", status: 200, body: [{ id: "r1" }] },
    ]);
    await expect(makeClient({ maxRetries: 2 }).listRules()).resolves.toEqual([{ id: "r1" }]);
    expect(server.hits("/rules")).toBe(3);
  });
});

describe("network failures", () => {
  test("retries a socket failure and then succeeds", async () => {
    const state = { calls: 0 };
    const fetchImpl: FetchLike = async () => {
      state.calls += 1;
      if (state.calls <= 2) {
        throw new Error("socket hang up");
      }
      return new Response(JSON.stringify([{ id: "ok" }]), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    };
    const client = new RitcClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listApps()).resolves.toEqual([{ id: "ok" }]);
    expect(state.calls).toBe(3);
  });

  test("rethrows the socket failure once retries are exhausted", async () => {
    const state = { calls: 0 };
    const fetchImpl: FetchLike = async () => {
      state.calls += 1;
      throw new Error("socket hang up");
    };
    const client = new RitcClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listApps()).rejects.toThrow("socket hang up");
    expect(state.calls).toBe(2);
  });
});

describe("timeouts and aborts", () => {
  test("aborts a hanging request after the per-attempt timeout", async () => {
    server.script("/channels/slow", [{ kind: "hang", ms: 300 }]);
    const started = Date.now();
    const error = await makeClient({ timeoutMs: 20, maxRetries: 0 }).getChannel("slow").catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(Date.now() - started).toBeLessThan(250);
  });

  test("retries a timed out attempt and then succeeds", async () => {
    server.script("/channels/slow", [{ kind: "hang", ms: 80 }, { kind: "json", status: 200, body: { id: "slow" } }]);
    const client = makeClient({ timeoutMs: 25, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getChannel("slow")).resolves.toEqual({ id: "slow" });
    expect(server.hits("/channels/slow")).toBe(2);
  });

  test("an already-aborted caller signal issues no request at all", async () => {
    const controller = new AbortController();
    controller.abort();
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return new Response("[]", { status: 200 });
    };
    const client = new RitcClient({ fetch: fetchImpl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listApps({ signal: controller.signal })).rejects.toThrow();
    expect(calls).toBe(0);
  });

  test("a caller abort is not retried", async () => {
    const controller = new AbortController();
    let calls = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      calls += 1;
      controller.abort();
      if (init?.signal?.aborted) {
        throw new Error("aborted by caller");
      }
      return new Response("[]", { status: 200 });
    };
    const client = new RitcClient({ fetch: fetchImpl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listApps({ signal: controller.signal })).rejects.toThrow();
    expect(calls).toBe(1);
  });

  test("aborting mid-flight rejects a hanging request", async () => {
    server.script("/channels/hang", [{ kind: "hang", ms: 200 }]);
    const controller = new AbortController();
    const client = makeClient({ timeoutMs: 5_000, maxRetries: 0 });
    const pending = client.getChannel("hang", { signal: controller.signal }).catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 10);
    expect(await pending).toBeInstanceOf(Error);
  });
});
