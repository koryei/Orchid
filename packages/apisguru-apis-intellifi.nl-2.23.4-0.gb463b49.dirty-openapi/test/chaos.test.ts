import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BrainClient,
  TimeoutError,
  parseRetryAfter,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status: number): Response {
  return new Response(null, { status });
}

/** Stateful fake Brain API: tracks resources and can inject failures. */
class FakeBrain {
  readonly store = new Map<string, Record<string, unknown>>();
  readonly log: { method: string; path: string; body: string | null }[] = [];
  failures: { status: number; retryAfter?: string; times: number }[] = [];

  fetch: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? init.body : null;
    this.log.push({ method, path: url.pathname, body });
    const injected = this.failures.shift();
    if (injected && injected.times > 0) {
      injected.times -= 1;
      if (injected.times > 0) {
        this.failures.unshift(injected);
      }
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (injected.retryAfter !== undefined) {
        headers["Retry-After"] = injected.retryAfter;
      }
      return json({ message: `injected ${injected.status}` }, injected.status, headers);
    }
    const segments = url.pathname.split("/").filter(Boolean);
    const last = segments[segments.length - 1] ?? "";
    if (method === "GET" && last === "authinfo") {
      return json({ authenticated: true });
    }
    if (method === "POST") {
      const id = `id-${this.store.size + 1}`;
      this.store.set(id, body === null ? {} : { raw: body });
      return json({ _id: id, created: true }, 201);
    }
    if (method === "PUT") {
      this.store.set(last, body === null ? {} : { raw: body });
      return json({ _id: last, updated: true });
    }
    if (method === "DELETE") {
      if (!this.store.has(last)) {
        return json({ message: "not found" }, 404);
      }
      this.store.delete(last);
      return empty(204);
    }
    if (segments.length >= 3) {
      if (!this.store.has(last)) {
        return json({ message: "not found" }, 404);
      }
      return json({ _id: last, ...this.store.get(last) });
    }
    return json({ results: [], count: 0 });
  };
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After seconds then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new BrainClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getAuthinfo()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("falls back to exponential backoff when Retry-After is garbage", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? json({ message: "slow" }, 429, { "Retry-After": "not-a-number" }) : json({ ok: 1 })
    );
    const client = new BrainClient({ fetch, maxRetries: 3, baseDelayMs: 1, maxDelayMs: 5 });
    await expect(client.getEvents()).resolves.toEqual({ ok: 1 });
    expect(calls).toHaveLength(3);
  });

  test("surfaces ApiError 429 once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "slow" }, 429, { "Retry-After": "0" }));
    const client = new BrainClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.getItems().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(calls).toHaveLength(3);
  });

  test("caps Retry-After at maxDelayMs so a hostile header cannot stall", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "3600" }) : json({ ok: true })
    );
    const client = new BrainClient({ fetch, maxRetries: 2, baseDelayMs: 1, maxDelayMs: 5 });
    const started = Date.now();
    await expect(client.getAuthinfo()).resolves.toEqual({ ok: true });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("parseRetryAfter understands seconds, HTTP dates and junk", () => {
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter("0.5")).toBe(500);
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("soon")).toBeNull();
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:03 GMT", now)).toBe(3000);
    expect(parseRetryAfter("Mon, 01 Jan 2020 00:00:00 GMT", now)).toBe(0);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "bad gateway" }, 502) : json({ ok: true })
    );
    const client = new BrainClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getServices()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 twice and reports the final status", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new BrainClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getUsers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("retries 504 gateway timeouts", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "timeout" }, 504) : json({ ok: true })
    );
    const client = new BrainClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getPresences()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries network level TypeErrors", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new TypeError("fetch failed");
      }
      return json({ ok: true });
    };
    const client = new BrainClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getAuthinfo()).resolves.toEqual({ ok: true });
    expect(attempt).toBe(2);
  });

  test("does not retry non-retryable 500", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "boom" }, 500));
    const client = new BrainClient({ fetch, maxRetries: 3 });
    await expect(client.getAuthinfo()).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("aborts a hanging request and throws TimeoutError", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new BrainClient({ fetch: fetchImpl, timeoutMs: 10, maxRetries: 0 });
    await expect(client.getAuthinfo()).rejects.toBeInstanceOf(TimeoutError);
  });

  test("retries after a timeout and then succeeds", async () => {
    let attempt = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      attempt += 1;
      if (attempt === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        });
      }
      return json({ ok: true });
    };
    const client = new BrainClient({
      fetch: fetchImpl,
      timeoutMs: 10,
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await expect(client.getAuthinfo()).resolves.toEqual({ ok: true });
    expect(attempt).toBe(2);
  });

  test("caller abort is never retried", async () => {
    let calls = 0;
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) => {
      calls += 1;
      controller.abort();
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("caller aborted")));
        if (init?.signal?.aborted === true) {
          reject(new Error("caller aborted"));
        }
      });
    };
    const client = new BrainClient({ fetch: fetchImpl, maxRetries: 5, baseDelayMs: 1 });
    await expect(client.getAuthinfo({ signal: controller.signal })).rejects.toThrow("caller aborted");
    expect(calls).toBe(1);
  });

  test("pre-aborted caller signal is forwarded to fetch", async () => {
    const seen: { aborted: boolean } = { aborted: false };
    const fetchImpl: FetchLike = (_input, init) => {
      seen.aborted = init?.signal?.aborted === true;
      return Promise.reject(new Error("aborted before send"));
    };
    const controller = new AbortController();
    controller.abort();
    const client = new BrainClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAuthinfo({ signal: controller.signal })).rejects.toThrow(
      "aborted before send"
    );
    expect(seen.aborted).toBe(true);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON on 200 raises a malformed JSON ApiError", async () => {
    const { fetch } = mockFetch(
      () => new Response('{"results":[1,2', { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new BrainClient({ fetch, maxRetries: 0 });
    const error = await client.getItems().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("malformed JSON on an error status is preserved as the body", async () => {
    const { fetch } = mockFetch(
      () => new Response("<html>bad gateway</html>", { status: 502, headers: { "Content-Type": "text/html" } })
    );
    const client = new BrainClient({ fetch, maxRetries: 0 });
    const error = await client.getItems().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("empty 204 response resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new BrainClient({ fetch });
    await expect(client.deleteItem("abc")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("empty 200 body resolves to undefined without JSON errors", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new BrainClient({ fetch });
    await expect(client.getAuthinfo()).resolves.toBeUndefined();
  });

  test("JSON array bodies are parsed", async () => {
    const { fetch } = mockFetch(() => json([{ _id: "a" }, { _id: "b" }]));
    const client = new BrainClient({ fetch });
    await expect(client.getSpots()).resolves.toEqual([{ _id: "a" }, { _id: "b" }]);
  });

  test("content-type without json but JSON body still parses", async () => {
    const { fetch } = mockFetch(() => new Response('{"a":1}', { status: 200 }));
    const client = new BrainClient({ fetch });
    await expect(client.getAuthinfo()).resolves.toEqual({ a: 1 });
  });
});

describe("chaos: single-flight OAuth refresh", () => {
  test("concurrent 401s trigger exactly one refresh", async () => {
    let refreshes = 0;
    const validTokens = new Set<string>();
    const fetchImpl: FetchLike = async (input, init) => {
      const headers = new Headers(init?.headers);
      const auth = headers.get("Authorization") ?? "";
      const token = auth.replace("Bearer ", "");
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (!validTokens.has(token)) {
        return json({ message: "expired" }, 401);
      }
      return json({ ok: true, path: url.pathname });
    };
    const client = new BrainClient({
      fetch: fetchImpl,
      token: "stale",
      maxRetries: 0,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        const next = `fresh-${refreshes}`;
        validTokens.add(next);
        return next;
      },
    });
    const results = await Promise.all([
      client.getAuthinfo(),
      client.getItems(),
      client.getEvents(),
      client.getUsers(),
    ]);
    expect(refreshes).toBe(1);
    expect(client.accessToken).toBe("fresh-1");
    expect(results).toHaveLength(4);
    expect(results.every((entry) => entry !== undefined)).toBe(true);
  });

  test("a request holding a stale token reuses the refreshed one", async () => {
    let refreshes = 0;
    const client = new BrainClient({
      fetch: async () => json({ ok: true }),
      token: "stale",
      refreshToken: async () => {
        refreshes += 1;
        return `fresh-${refreshes}`;
      },
    });
    const first = await client.refreshAccessToken("stale");
    const second = await client.refreshAccessToken("stale");
    expect(first).toBe("fresh-1");
    expect(second).toBe("fresh-1");
    expect(refreshes).toBe(1);
  });

  test("401 without a refresher surfaces ApiError 401", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new BrainClient({ fetch, token: "t", maxRetries: 2 });
    const error = await client.getAuthinfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(calls).toHaveLength(1);
  });

  test("a failing refresher propagates and resets the in-flight lock", async () => {
    let attempts = 0;
    const client = new BrainClient({
      fetch: async () => json({ message: "unauthorized" }, 401),
      token: "stale",
      maxRetries: 0,
      refreshToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh backend down");
        }
        return "fresh";
      },
    });
    await expect(client.getAuthinfo()).rejects.toThrow("refresh backend down");
    await expect(client.refreshAccessToken("stale")).resolves.toBe("fresh");
    expect(attempts).toBe(2);
  });

  test("401 is retried only once per request", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new BrainClient({
      fetch,
      token: "stale",
      maxRetries: 3,
      refreshToken: async () => {
        refreshes += 1;
        return `fresh-${refreshes}`;
      },
    });
    const error = await client.getAuthinfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(2);
    expect(refreshes).toBe(1);
  });

  test("bearer token is attached to every request header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new BrainClient({ fetch, token: "abc", apiKey: "key", sessionCookie: "sid" });
    await client.getAuthinfo();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("key");
    expect(calls[0]?.headers.get("Cookie")).toBe("brain.sid=sid");
  });
});

describe("chaos: stateful mock API and MCP integration", () => {
  test("fake brain API keeps state across create, read and delete", async () => {
    const brain = new FakeBrain();
    const client = new BrainClient({ fetch: brain.fetch, maxRetries: 0 });
    const created = await client.addItem({ label: "Door" });
    expect(created).toEqual({ _id: "id-1", created: true });
    const read = await client.getItemById("id-1");
    expect(read).toEqual({ _id: "id-1", raw: '{"label":"Door"}' });
    await expect(client.deleteItem("id-1")).resolves.toBeUndefined();
    const missing = await client.getItemById("id-1").catch((err: unknown) => err);
    expect(missing instanceof ApiError).toBe(true);
    expect(brain.store.size).toBe(0);
  });

  test("stateful 429 injection is transparently retried", async () => {
    const brain = new FakeBrain();
    brain.failures.push({ status: 429, retryAfter: "0", times: 2 });
    const client = new BrainClient({ fetch: brain.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getAuthinfo()).resolves.toEqual({ authenticated: true });
    expect(brain.log).toHaveLength(3);
  });

  test("MCP tool survives a transient 503 from the mock API", async () => {
    const brain = new FakeBrain();
    brain.failures.push({ status: 503, times: 1 });
    const server = createMcpServer(new BrainClient({ fetch: brain.fetch, maxRetries: 2, baseDelayMs: 1 }));
    const result = await server.callTool("get_authinfo", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"authenticated":true}');
  });

  test("MCP tool reports a timeout as an error result", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const server = createMcpServer(new BrainClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 }));
    const result = await server.callTool("get_items", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("MCP list tool forwards pagination through the stateful API", async () => {
    const brain = new FakeBrain();
    const server = createMcpServer(new BrainClient({ fetch: brain.fetch, maxRetries: 0 }));
    const result = await server.callTool("get_spots", { limit: 3, filter: { is_present: true } });
    expect(result.isError).toBeUndefined();
    expect(brain.log[0]?.path).toBe("/api/spots");
  });
});
