import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError } from "../src/client.js";
import { createResilientClient } from "../src/resilient.js";
import { startChaosMock, type ChaosMock } from "./chaos-mock.js";

const HUB = { subscriptionId: "sub-1", resourceGroupName: "rg-1", resourceName: "hub-1" };

let mock: ChaosMock;

beforeAll(() => {
  mock = startChaosMock();
});

afterAll(async () => {
  await mock.stop();
});

beforeEach(() => {
  mock.reset();
  mock.requests.length = 0;
});

interface ClientOverrides {
  maxRetries?: number;
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
  onRetry?: (info: { attempt: number; status: number; delayMs: number }) => void;
}

function client(overrides: ClientOverrides = {}) {
  return createResilientClient({
    baseUrl: mock.baseUrl,
    baseDelayMs: 1,
    maxRetries: 3,
    timeoutMs: 250,
    ...overrides,
  });
}

describe("429 throttling", () => {
  test("retries a 429 honouring Retry-After seconds", async () => {
    mock.script({ kind: "throttle", retryAfter: 0 });
    const hub = await client().getHub(HUB);
    expect(hub?.name).toBe("hub-1");
    expect(mock.requests.length).toBe(2);
  });

  test("retries consecutive 429 responses until the budget recovers", async () => {
    mock.script({ kind: "throttle", retryAfter: 0 }, { kind: "throttle", retryAfter: 0 }, { kind: "throttle", retryAfter: 0 });
    const hub = await client().getHub(HUB);
    expect(hub?.name).toBe("hub-1");
    expect(mock.requests.length).toBe(4);
  });

  test("gives up after the retry budget and surfaces the 429 status", async () => {
    const delays: number[] = [];
    mock.script(
      { kind: "throttle", retryAfter: 1 },
      { kind: "throttle", retryAfter: 1 },
      { kind: "throttle", retryAfter: 1 },
      { kind: "throttle", retryAfter: 1 }
    );
    const failing = client({ maxRetries: 1, onRetry: (info) => delays.push(info.delayMs) });
    const error = await failing.getHub(HUB).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect(mock.requests.length).toBe(2);
    expect(delays).toEqual([1_000]);
  });
});

describe("transient outages", () => {
  test("retries a 502 bad gateway", async () => {
    mock.script({ kind: "bad-gateway" });
    await expect(client().getHub(HUB)).resolves.toBeDefined();
    expect(mock.requests.length).toBe(2);
  });

  test("retries a 503 service unavailable", async () => {
    mock.script({ kind: "unavailable" });
    await expect(client().getHub(HUB)).resolves.toBeDefined();
    expect(mock.requests.length).toBe(2);
  });

  test("retries a 504 gateway timeout", async () => {
    mock.script({ kind: "gateway-timeout" });
    await expect(client().getHub(HUB)).resolves.toBeDefined();
    expect(mock.requests.length).toBe(2);
  });

  test("retries a mixed 502/503/504 outage sequence", async () => {
    mock.script({ kind: "bad-gateway" }, { kind: "unavailable" }, { kind: "gateway-timeout" });
    const hub = await client().getHub(HUB);
    expect(hub?.name).toBe("hub-1");
    expect(mock.requests.length).toBe(4);
  });

  test("does not retry a 500 server error", async () => {
    mock.script({ kind: "server-error" });
    await expect(client().getHub(HUB)).rejects.toBeInstanceOf(ApiError);
    expect(mock.requests.length).toBe(1);
  });
});

describe("timeouts and aborts", () => {
  test("aborts a hung request at the per-attempt timeout", async () => {
    mock.script({ kind: "hang", retryAfter: 5_000 });
    const started = Date.now();
    await expect(client({ timeoutMs: 60, maxRetries: 0 }).getHub(HUB)).rejects.toThrow("timed out");
    expect(Date.now() - started).toBeLessThan(1_500);
  });

  test("honours a caller-supplied AbortSignal", async () => {
    mock.script({ kind: "hang", retryAfter: 5_000 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 30);
    const abortable = ((input: RequestInfo | URL, init?: RequestInit) =>
      globalThis.fetch(input, { ...init, signal: controller.signal })) as typeof globalThis.fetch;
    const aborted = client({ fetch: abortable, timeoutMs: 5_000, maxRetries: 0 });
    await expect(aborted.getHub(HUB)).rejects.toBeDefined();
  });
});

describe("malformed and empty bodies", () => {
  test("surfaces malformed JSON on a 200 as an ApiError", async () => {
    mock.script({ kind: "malformed" });
    await expect(client().getHub(HUB)).rejects.toBeInstanceOf(ApiError);
  });

  test("treats a 204 No Content response as an empty success", async () => {
    mock.script({ kind: "empty" });
    await expect(client().getHub(HUB)).resolves.toBeUndefined();
  });

  test("deleteHub accepts the native 204 from the mock", async () => {
    await expect(client().deleteHub(HUB)).resolves.toBeUndefined();
    expect(mock.requests[0]?.method).toBe("DELETE");
  });
});
