import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { GreengrassV2ApiError, GreengrassV2Client } from "../src/client";
import { createRefreshState, refreshTokenOnce } from "../src/hardened";
import { SecureGreengrassV2Client } from "../src/secure";
import { callTool, findTool } from "../src/mcp";

interface Hit {
  path: string;
  method: string;
  authorization: string | null;
}

const hits: Hit[] = [];
const counters = new Map<string, number>();

function bump(key: string): number {
  const next = (counters.get(key) ?? 0) + 1;
  counters.set(key, next);
  return next;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch(req): Response {
    const url = new URL(req.url);
    hits.push({
      path: url.pathname,
      method: req.method,
      authorization: req.headers.get("Authorization"),
    });
    const path = url.pathname;

    if (path === "/oauth/protected") {
      return req.headers.get("Authorization") === "Bearer token-1"
        ? json({ authorized: true })
        : json({ message: "expired" }, 401);
    }
    if (path === "/oauth/expired") {
      return json({ message: "expired" }, 401);
    }
    if (path === "/oauth/flaky") {
      const n = bump(path);
      if (n === 1) return json({ message: "expired" }, 401);
      return json({ authorized: true });
    }
    return json({ path });
  },
});

const BASE = `http://127.0.0.1:${server.port}`;

beforeAll(() => {
  hits.length = 0;
  counters.clear();
});

afterAll(() => {
  server.stop(true);
});

describe("chaos: single-flight OAuth token refresh", () => {
  test("concurrent refreshes share one in-flight promise", async () => {
    const state = createRefreshState();
    let produced = 0;
    const produce = async (): Promise<string> => {
      produced += 1;
      await sleep(10);
      return `token-${produced}`;
    };

    const results = await Promise.all(
      Array.from({ length: 20 }, () => refreshTokenOnce(state, produce))
    );

    expect(produced).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(state.token).toBe("token-1");
    expect(state.inflight).toBeNull();
  });

  test("a failed refresh clears the in-flight slot so a later call can retry", async () => {
    const state = createRefreshState();
    let produced = 0;
    const failing = async (): Promise<string> => {
      produced += 1;
      throw new Error("refresh failed");
    };

    await expect(refreshTokenOnce(state, failing)).rejects.toThrow(/refresh failed/);
    expect(state.inflight).toBeNull();
    const token = await refreshTokenOnce(state, async () => {
      produced += 1;
      return "token-ok";
    });
    expect(token).toBe("token-ok");
    expect(produced).toBe(2);
  });

  test("a burst of 401 responses refreshes the token exactly once", async () => {
    let produced = 0;
    const produce = async (): Promise<string> => {
      produced += 1;
      await sleep(20);
      return "token-1";
    };
    const client = new SecureGreengrassV2Client({ baseUrl: BASE, refreshAccessToken: produce });

    const results = await Promise.all(
      Array.from({ length: 8 }, () => client.send("Protected", "/oauth/protected", "GET"))
    );

    expect(produced).toBe(1);
    expect(results.every((res) => res.authorized === true)).toBe(true);
    expect(client.accessToken).toBe("token-1");
  });

  test("the refreshed token is sent as a bearer header on the retried request", async () => {
    const client = new SecureGreengrassV2Client({
      baseUrl: BASE,
      refreshAccessToken: async () => "token-1",
    });
    await client.send("Protected", "/oauth/protected", "GET");
    const authorized = hits.filter(
      (hit) => hit.path === "/oauth/protected" && hit.authorization === "Bearer token-1"
    );
    expect(authorized.length).toBeGreaterThan(0);
  });

  test("a persistent 401 re-authorizes at most once and then throws", async () => {
    let produced = 0;
    const client = new SecureGreengrassV2Client({
      baseUrl: BASE,
      refreshAccessToken: async () => {
        produced += 1;
        return `token-${produced}`;
      },
    });
    const before = hits.filter((hit) => hit.path === "/oauth/expired").length;

    await expect(client.send("Expired", "/oauth/expired", "GET")).rejects.toBeInstanceOf(
      GreengrassV2ApiError
    );

    expect(produced).toBe(1);
    expect(hits.filter((hit) => hit.path === "/oauth/expired").length - before).toBe(2);
  });

  test("a 401 without a refresh producer is surfaced without looping", async () => {
    const client = new SecureGreengrassV2Client({ baseUrl: BASE });
    const before = hits.filter((hit) => hit.path === "/oauth/expired").length;
    await expect(client.send("Expired", "/oauth/expired", "GET")).rejects.toMatchObject({
      status: 401,
    });
    expect(hits.filter((hit) => hit.path === "/oauth/expired").length - before).toBe(1);
  });

  test("a transient 401 is recovered by one refresh and one retry", async () => {
    const client = new SecureGreengrassV2Client({
      baseUrl: BASE,
      refreshAccessToken: async () => "token-1",
    });
    const res = await client.send("Flaky", "/oauth/flaky", "GET");
    expect(res.authorized).toBe(true);
  });
});

describe("chaos: abort semantics", () => {
  test("an already-aborted signal is never dispatched twice", async () => {
    const calls: string[] = [];
    const stub = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls.push(String(input));
      if (init?.signal?.aborted === true) {
        throw new DOMException("aborted", "AbortError");
      }
      return json({ ok: true });
    };
    const controller = new AbortController();
    controller.abort();
    const client = new GreengrassV2Client({
      fetch: stub as typeof globalThis.fetch,
      maxRetries: 3,
    });

    await expect(
      client.send("Aborted", "/aborted", "GET", { signal: controller.signal })
    ).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  test("a caller abort mid-flight is not retried", async () => {
    const calls: string[] = [];
    const stub = async (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        calls.push("call");
        const signal = init?.signal;
        if (signal?.aborted === true) {
          reject(new DOMException("aborted", "AbortError"));
          return;
        }
        signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), {
          once: true,
        });
      });
    const controller = new AbortController();
    const client = new GreengrassV2Client({
      fetch: stub as typeof globalThis.fetch,
      maxRetries: 3,
      timeoutMs: 5_000,
    });

    const pending = client.send("Slow", "/slow", "GET", { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });
});
