import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  GreengrassV2ApiError,
  GreengrassV2Client,
  SDK_ENDPOINTS,
  type JsonObject,
  type OperationName,
} from "../src/client";
import { SecureGreengrassV2Client } from "../src/secure";

interface Hit {
  path: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const hits: Hit[] = [];
const counters = new Map<string, number>();
let tagState: Record<string, string> = {};

function bump(key: string): number {
  const next = (counters.get(key) ?? 0) + 1;
  counters.set(key, next);
  return next;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hitsFor(path: string): Hit[] {
  return hits.filter((hit) => hit.path === path);
}

function countOf(path: string): number {
  return hitsFor(path).length;
}

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  async fetch(req): Promise<Response> {
    const url = new URL(req.url);
    const body = req.method === "GET" || req.method === "DELETE" ? undefined : await req.text();
    hits.push({ path: url.pathname, method: req.method, headers: req.headers, body });
    const path = url.pathname;

    if (path === "/chaos/ratelimit") {
      const n = bump(path);
      return n <= 2 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ after: n });
    }
    if (path === "/chaos/ratelimit-numeric") {
      const n = bump(path);
      return n === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0.1" })
        : json({ after: n });
    }
    if (path === "/chaos/ratelimit-forever") {
      bump(path);
      return json({ message: "slow down" }, 429, { "Retry-After": "0" });
    }
    if (path === "/chaos/ratelimit-jitter") {
      bump(path);
      return json({ message: "slow down" }, 429, { "Retry-After": "not-a-number" });
    }
    if (path === "/chaos/outage") {
      const n = bump(path);
      if (n === 1) return json({ message: "bad gateway" }, 502);
      if (n === 2) return json({ message: "unavailable" }, 503);
      if (n === 3) return json({ message: "timeout" }, 504);
      return json({ recoveredAfter: n });
    }
    if (path === "/chaos/down") {
      bump(path);
      return json({ message: "unavailable" }, 503);
    }
    if (path === "/chaos/server-error") {
      const n = bump(path);
      return n === 1 ? json({ message: "boom" }, 500) : json({ ok: true });
    }
    if (path === "/chaos/hang") {
      return new Promise<Response>((resolve) => {
        const done = (): void => resolve(new Response("aborted", { status: 499 }));
        if (req.signal.aborted) {
          done();
          return;
        }
        req.signal.addEventListener("abort", done, { once: true });
      });
    }
    if (path === "/chaos/malformed") {
      return new Response('{"broken": ', { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (path === "/chaos/malformed-error") {
      return new Response('{"broken": Bearer abcdefghijklmnop', { status: 400 });
    }
    if (path === "/chaos/empty") {
      return new Response(null, { status: 204 });
    }
    if (path === "/chaos/empty-ok") {
      return new Response("", { status: 200 });
    }
    if (path === "/chaos/tags") {
      if (req.method === "POST") {
        const sent = JSON.parse(body ?? "{}") as { tags?: Record<string, string> };
        tagState = { ...tagState, ...(sent.tags ?? {}) };
      }
      return json({ tags: tagState });
    }
    if (path === "/chaos/page") {
      const token = url.searchParams.get("nextToken");
      if (token === null) return json({ page: 1, nextToken: "p2" });
      if (token === "p2") return json({ page: 2, nextToken: "p3" });
      return json({ page: 3 });
    }
    if (path === "/chaos/echo-retry") {
      const n = bump(path);
      return n === 1 ? json({ message: "again" }, 429, { "Retry-After": "0" }) : json({ ok: true });
    }
    return json({ path, method: req.method });
  },
});

const BASE = `http://127.0.0.1:${server.port}`;

function makeClient(overrides: { timeoutMs?: number; maxRetries?: number } = {}): GreengrassV2Client {
  return new GreengrassV2Client({ baseUrl: BASE, ...overrides });
}

beforeAll(() => {
  hits.length = 0;
  counters.clear();
  tagState = {};
});

afterAll(() => {
  server.stop(true);
});

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("retries a 429 twice and then succeeds", async () => {
    const client = makeClient({ maxRetries: 3 });
    const res = await client.send("RateLimited", "/chaos/ratelimit", "GET");
    expect(res.after).toBe(3);
    expect(hitsFor("/chaos/ratelimit")).toHaveLength(3);
  });

  test("honours a numeric Retry-After header before retrying", async () => {
    const client = makeClient({ maxRetries: 2 });
    const started = Date.now();
    const res = await client.send("RateLimited", "/chaos/ratelimit-numeric", "GET");
    const elapsed = Date.now() - started;
    expect(res.after).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(90);
    expect(hitsFor("/chaos/ratelimit-numeric")).toHaveLength(2);
  });

  test("falls back to exponential backoff when Retry-After is not a number", async () => {
    const client = makeClient({ maxRetries: 1 });
    const started = Date.now();
    await expect(client.send("Jitter", "/chaos/ratelimit-jitter", "GET")).rejects.toBeInstanceOf(
      GreengrassV2ApiError
    );
    expect(Date.now() - started).toBeGreaterThanOrEqual(50);
    expect(hitsFor("/chaos/ratelimit-jitter")).toHaveLength(2);
  });

  test("surfaces the parsed body once the retry budget is exhausted", async () => {
    const client = makeClient({ maxRetries: 1 });
    let caught: unknown;
    try {
      await client.send("RateLimited", "/chaos/ratelimit-forever", "GET");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(GreengrassV2ApiError);
    const apiError = caught as GreengrassV2ApiError;
    expect(apiError.status).toBe(429);
    expect((apiError.body as JsonObject).message).toBe("slow down");
    expect(hitsFor("/chaos/ratelimit-forever")).toHaveLength(2);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries a 502, 503 and 504 sequence until the service recovers", async () => {
    const client = makeClient({ maxRetries: 4 });
    const res = await client.send("Outage", "/chaos/outage", "GET");
    expect(res.recoveredAfter).toBe(4);
    expect(hitsFor("/chaos/outage")).toHaveLength(4);
  });

  test("retries a 500 server error", async () => {
    const client = makeClient({ maxRetries: 2 });
    const res = await client.send("ServerError", "/chaos/server-error", "GET");
    expect(res.ok).toBe(true);
    expect(hitsFor("/chaos/server-error")).toHaveLength(2);
  });

  test("throws the last 503 after maxRetries", async () => {
    const client = makeClient({ maxRetries: 2 });
    await expect(client.send("Down", "/chaos/down", "GET")).rejects.toMatchObject({ status: 503 });
    expect(hitsFor("/chaos/down")).toHaveLength(3);
  });

  test("a hardened client retries transient outages too", async () => {
    const client = new SecureGreengrassV2Client({ baseUrl: BASE, maxRetries: 1 });
    const before = countOf("/chaos/down");
    await expect(client.send("Down", "/chaos/down", "GET")).rejects.toMatchObject({ status: 503 });
    expect(countOf("/chaos/down") - before).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request after the timeout and retries once", async () => {
    const client = makeClient({ timeoutMs: 25, maxRetries: 1 });
    const before = countOf("/chaos/hang");
    await expect(client.send("Hang", "/chaos/hang", "GET")).rejects.toThrow();
    expect(countOf("/chaos/hang") - before).toBe(2);
  });

  test("an already-aborted signal is never sent", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = makeClient({ maxRetries: 2 });
    const before = countOf("/chaos/hang");
    await expect(
      client.send("Hang", "/chaos/hang", "GET", { signal: controller.signal })
    ).rejects.toThrow();
    expect(countOf("/chaos/hang") - before).toBe(0);
  });

  test("a caller abort mid-flight is not retried", async () => {
    const controller = new AbortController();
    const client = makeClient({ timeoutMs: 5_000, maxRetries: 3 });
    const before = countOf("/chaos/hang");
    const pending = client.send("Hang", "/chaos/hang", "GET", { signal: controller.signal });
    setTimeout(() => controller.abort(), 20);
    await expect(pending).rejects.toThrow();
    expect(countOf("/chaos/hang") - before).toBe(1);
  });

  test("a hardened client aborts a hanging request on timeout", async () => {
    const client = new SecureGreengrassV2Client({ baseUrl: BASE, timeoutMs: 25, maxRetries: 0 });
    const before = countOf("/chaos/hang");
    await expect(client.send("Hang", "/chaos/hang", "GET")).rejects.toThrow();
    expect(countOf("/chaos/hang") - before).toBe(1);
  });
});

describe("chaos: malformed and empty responses", () => {
  test("returns the raw text when a 200 body is malformed JSON", async () => {
    const client = makeClient();
    const res = await client.send("Malformed", "/chaos/malformed", "GET");
    expect(typeof (res as unknown)).toBe("string");
    expect(String(res)).toContain('{"broken": ');
  });

  test("a malformed error body is surfaced as text, not a parse crash", async () => {
    const client = makeClient();
    let caught: unknown;
    try {
      await client.send("Malformed", "/chaos/malformed-error", "GET");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(GreengrassV2ApiError);
    const apiError = caught as GreengrassV2ApiError;
    expect(apiError.status).toBe(400);
    expect(typeof apiError.body).toBe("string");
  });

  test("an empty 204 resolves to an empty object", async () => {
    const client = makeClient();
    const res = await client.send("Empty", "/chaos/empty", "DELETE");
    expect(res).toEqual({});
  });

  test("an empty 200 body resolves to an empty object", async () => {
    const client = makeClient();
    const res = await client.send("Empty", "/chaos/empty-ok", "GET");
    expect(res).toEqual({});
  });

  test("an empty 204 from the hardened client resolves to an empty object", async () => {
    const client = new SecureGreengrassV2Client({ baseUrl: BASE });
    const res = await client.send("Empty", "/chaos/empty", "DELETE");
    expect(res).toEqual({});
  });
});

describe("chaos: stateful sequences", () => {
  test("pagination tokens drive a stateful multi-page walk", async () => {
    const client = makeClient();
    const first = await client.send("Page", "/chaos/page", "GET");
    const second = await client.send("Page", "/chaos/page", "GET", {
      query: { nextToken: String(first.nextToken) },
    });
    const third = await client.send("Page", "/chaos/page", "GET", {
      query: { nextToken: String(second.nextToken) },
    });
    expect([first.page, second.page, third.page]).toEqual([1, 2, 3]);
    expect(third.nextToken).toBeUndefined();
  });

  test("tag mutations are visible to the next read", async () => {
    const client = makeClient();
    await client.send("TagResource", "/chaos/tags", "POST", { body: { tags: { env: "prod" } } });
    await client.send("TagResource", "/chaos/tags", "POST", { body: { tags: { owner: "sre" } } });
    const res = await client.send("ListTags", "/chaos/tags", "GET");
    expect(res.tags).toEqual({ env: "prod", owner: "sre" });
  });

  test("a retried request re-sends exactly the same body", async () => {
    const client = makeClient({ maxRetries: 2 });
    const payload = { targetArn: "arn:aws:iot:us-east-1:1:thing/core", deploymentName: "d" };
    await client.send("Echo", "/chaos/echo-retry", "POST", { body: payload });
    const sent = hitsFor("/chaos/echo-retry").map((hit) => hit.body);
    expect(sent).toHaveLength(2);
    expect(sent[0]).toBe(sent[1]);
    expect(JSON.parse(sent[0] ?? "{}")).toEqual(payload);
  });

  test("every declared endpoint dispatches over real HTTP", async () => {
    const client = makeClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const template = endpoint.path.split("#")[0] ?? endpoint.path;
      const params: Record<string, unknown> = {};
      for (const match of template.matchAll(/\{([^}]+)\}/g)) {
        params[match[1] ?? ""] = "value";
      }
      if (endpoint.operationId === "UntagResource") {
        params.tagKeys = ["k1", "k2"];
      }
      const res = await client.request(endpoint.operationId as OperationName, params);
      expect(res.path).toBe(template.replace(/\{[^}]+\}/g, "value"));
    }
  });
});
