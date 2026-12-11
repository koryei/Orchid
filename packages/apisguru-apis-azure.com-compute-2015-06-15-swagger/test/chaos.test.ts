import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
  type RequestOptions,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

type Recorded = { path: string; method: string; authorization: string | null };

const recorded: Recorded[] = [];
const counters = new Map<string, number>();

function bump(key: string): number {
  const next = (counters.get(key) ?? 0) + 1;
  counters.set(key, next);
  return next;
}

function hits(path: string): number {
  return recorded.filter((entry) => entry.path === path).length;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        path: url.pathname,
        method: request.method,
        authorization: request.headers.get("authorization"),
      });
      const scenario = url.pathname.replace("/scenario/", "");
      switch (scenario) {
        case "ok":
          return json({ ok: true });
        case "rate-limit": {
          const hit = bump(scenario);
          return hit <= 2
            ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
            : json({ ok: true, hit });
        }
        case "transient": {
          const hit = bump(scenario);
          if (hit === 1) return json({ message: "bad gateway" }, 502);
          if (hit === 2) return json({ message: "unavailable" }, 503);
          if (hit === 3) return json({ message: "gateway timeout" }, 504);
          return json({ ok: true, hit });
        }
        case "always-503":
          return json({ message: "unavailable" }, 503);
        case "hang":
          await new Promise<void>((resolve) => {
            request.signal.addEventListener("abort", () => resolve(), { once: true });
          });
          return new Response(null, { status: 499 });
        case "malformed":
          return new Response("{not-json", { status: 200 });
        case "empty":
          return new Response(null, { status: 204 });
        case "empty-ok":
          return new Response("", { status: 200 });
        case "error-text":
          return new Response("upstream exploded", { status: 500 });
        default:
          return json({ message: "unknown scenario" }, 404);
      }
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(async () => {
  await server.stop(true);
});

beforeEach(() => {
  recorded.length = 0;
  counters.clear();
});

function makeClient(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    baseUrl,
    subscriptionId: "sub-1",
    token: "token-1",
    maxRetries: 0,
    baseDelayMs: 1,
    ...overrides,
  });
}

function scenario<T = JsonObject>(
  client: OrchidClient,
  name: string,
  options: RequestOptions = {}
): Promise<T> {
  return client.send<T>("GET", "/scenario/{name}", { pathParams: { name }, signal: options.signal });
}

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("retries two 429 responses honouring Retry-After and then succeeds", async () => {
    const client = makeClient({ maxRetries: 2 });
    const result = await scenario<{ ok: boolean; hit: number }>(client, "rate-limit");
    expect(result).toEqual({ ok: true, hit: 3 });
    expect(hits("/scenario/rate-limit")).toBe(3);
  });

  test("surfaces the 429 as an ApiError once retries are exhausted", async () => {
    const client = makeClient({ maxRetries: 1 });
    const error = await scenario(client, "always-503").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(hits("/scenario/always-503")).toBe(2);
  });

  test("does not retry when maxRetries is zero", async () => {
    const client = makeClient({ maxRetries: 0 });
    await expect(scenario(client, "always-503")).rejects.toThrow("HTTP 503");
    expect(hits("/scenario/always-503")).toBe(1);
  });
});

describe("chaos: 502/503/504 transient outages", () => {
  test("retries 502, 503 and 504 in order before succeeding", async () => {
    const client = makeClient({ maxRetries: 3 });
    const result = await scenario<{ ok: boolean; hit: number }>(client, "transient");
    expect(result).toEqual({ ok: true, hit: 4 });
    expect(hits("/scenario/transient")).toBe(4);
  });

  test("stops retrying at the configured budget", async () => {
    const client = makeClient({ maxRetries: 2 });
    await expect(scenario(client, "transient")).rejects.toThrow("HTTP 504");
    expect(hits("/scenario/transient")).toBe(3);
  });

  test("does not retry a non-retryable 500 and preserves the text body", async () => {
    const client = makeClient({ maxRetries: 3 });
    const error = await scenario(client, "error-text").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
    expect(hits("/scenario/error-text")).toBe(1);
  });
});

describe("chaos: AbortController timeouts and caller cancellation", () => {
  test("aborts a hanging request when the per-attempt timeout expires", async () => {
    const client = makeClient({ timeoutMs: 40, maxRetries: 0 });
    const error = await scenario(client, "hang").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
    if (error instanceof Error) {
      expect(error.message.toLowerCase()).toContain("abort");
    }
  });

  test("stops retrying as soon as the caller aborts mid-flight", async () => {
    const controller = new AbortController();
    const client = makeClient({ timeoutMs: 5000, maxRetries: 3 });
    const pending = scenario(client, "hang", { signal: controller.signal }).catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 20);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
    expect(hits("/scenario/hang")).toBe(1);
  });

  test("honours a signal that is already aborted before the request starts", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = makeClient({ timeoutMs: 5000, maxRetries: 2 });
    await expect(scenario(client, "ok", { signal: controller.signal })).rejects.toThrow();
    expect(hits("/scenario/ok")).toBe(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a successful response", async () => {
    const client = makeClient();
    await expect(scenario(client, "malformed")).rejects.toThrow("Malformed JSON response");
  });

  test("resolves undefined for an empty 204 response", async () => {
    const client = makeClient();
    await expect(scenario(client, "empty")).resolves.toBeUndefined();
  });

  test("resolves undefined for an empty 200 body", async () => {
    const client = makeClient();
    await expect(scenario(client, "empty-ok")).resolves.toBeUndefined();
  });

  test("keeps malformed JSON of an error response as the ApiError body", async () => {
    const client = makeClient();
    const error = await scenario(client, "missing-scenario").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "unknown scenario" });
    }
  });
});
