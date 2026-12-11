/**
 * Stateful chaos mock HTTP and OAuth refresh race suite.
 *
 * Each test drives the real SDK/MCP surface against a scripted, stateful mock
 * transport and asserts the transport contract holds under hostile
 * conditions: rate limiting with `Retry-After`, transient 5xx outages,
 * aborted timeouts, truncated or malformed bodies, empty 204 responses and
 * concurrent single-flight token refreshes.
 */
import { describe, expect, test } from "bun:test";
import { DirectoryApiError, DirectoryClient } from "../src/client";
import { HardenedDirectoryClient, singleFlightToken } from "../src/hardened";
import { callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
  signal: AbortSignal | null;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
      signal: init?.signal ?? null,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(status: number, body: string): Response {
  return new Response(body, { status });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}
): DirectoryClient {
  return new DirectoryClient({
    baseUrl: "https://admin.googleapis.com",
    token: "chaos-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 1000,
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Reads a thrown value as a DirectoryApiError after asserting its class. */
function asApiError(err: unknown): DirectoryApiError {
  expect(err instanceof DirectoryApiError).toBe(true);
  if (!(err instanceof DirectoryApiError)) {
    throw new Error("expected a DirectoryApiError");
  }
  return err;
}

/** A fetch that never resolves until the caller's AbortSignal fires. */
function hangingFetch(): typeof globalThis.fetch {
  const impl = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        return;
      }
      if (signal.aborted) {
        reject(new DOMException("The operation was aborted.", "AbortError"));
        return;
      }
      signal.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")));
    });
  return impl as typeof globalThis.fetch;
}

describe("chaos: 429 rate limiting", () => {
  test("honours a fractional Retry-After delay before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: "rate" }, { "Retry-After": "0.05" }) : jsonResponse(200, { users: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const start = performance.now();
    const result = await client.usersList({ domain: "example.com" });
    expect(result.users).toEqual([]);
    expect(calls).toHaveLength(2);
    expect(performance.now() - start).toBeGreaterThanOrEqual(40);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: "rate" }) : jsonResponse(200, { groups: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 2 });
    const groups = await client.groupsList({ domain: "example.com" });
    expect(groups.groups).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("ignores an HTTP-date Retry-After instead of parsing it as NaN", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: "rate" }, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" })
        : jsonResponse(200, {})
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await expect(client.customersGet("my_customer")).resolves.toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("caps Retry-After at 5000ms on the surfaced error", async () => {
    const { fetch } = mockTransport(() => jsonResponse(429, { error: "rate" }, { "Retry-After": "999" }));
    const client = makeClient(fetch);
    const err = asApiError(await client.usersGet("u1").catch((failure: unknown) => failure));
    expect(err.status).toBe(429);
    expect(err.retryAfterMs).toBe(5000);
  });

  test("exposes the parsed Retry-After in milliseconds for a short delay", async () => {
    const { fetch } = mockTransport(() => jsonResponse(429, { error: "rate" }, { "Retry-After": "0.4" }));
    const client = makeClient(fetch);
    const err = asApiError(await client.usersGet("u1").catch((failure: unknown) => failure));
    expect(err.retryAfterMs).toBe(400);
  });

  test("exhausts maxRetries on a persistent 429 and surfaces the last error", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(429, { error: "rate" }, { "Retry-After": "0.01" }));
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const err = asApiError(await client.usersGet("u1").catch((failure: unknown) => failure));
    expect(err.status).toBe(429);
    expect(calls).toHaveLength(3);
  });

  test("a stateful token bucket recovers every concurrent request", async () => {
    let remainingThrottled = 3;
    let total = 0;
    const { fetch, calls } = mockTransport(() => {
      total += 1;
      if (remainingThrottled > 0) {
        remainingThrottled -= 1;
        return jsonResponse(429, { error: "rate" }, { "Retry-After": "0.01" });
      }
      return jsonResponse(200, { items: [] });
    });
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    const results = await Promise.all([
      client.usersGet("u1"),
      client.usersGet("u2"),
      client.usersGet("u3"),
      client.usersGet("u4"),
      client.usersGet("u5"),
    ]);
    expect(results).toHaveLength(5);
    expect(total).toBe(8);
    expect(calls).toHaveLength(8);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries a 502 and then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(502, { error: "bad gateway" }) : jsonResponse(200, { id: "g1" })
    );
    const client = makeClient(fetch, { maxRetries: 1 });
    expect(await client.groupsGet("g1")).toEqual({ id: "g1" });
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 and then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: "unavailable" }) : jsonResponse(200, { id: "u1" })
    );
    const client = makeClient(fetch, { maxRetries: 1 });
    expect(await client.usersGet("u1")).toEqual({ id: "u1" });
    expect(calls).toHaveLength(2);
  });

  test("retries a 504 and then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(504, { error: "timeout" }) : jsonResponse(200, { id: "u1" })
    );
    const client = makeClient(fetch, { maxRetries: 1 });
    expect(await client.usersGet("u1")).toEqual({ id: "u1" });
    expect(calls).toHaveLength(2);
  });

  test("retries a network failure and then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) => {
      if (index === 0) {
        throw new TypeError("fetch failed");
      }
      return jsonResponse(200, { id: "u1" });
    });
    const client = makeClient(fetch, { maxRetries: 1 });
    expect(await client.usersGet("u1")).toEqual({ id: "u1" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces the last network failure once retries are exhausted", async () => {
    const { fetch, calls } = mockTransport((_call, index) => {
      throw new TypeError(`fetch failed ${index}`);
    });
    const client = makeClient(fetch, { maxRetries: 2 });
    const err = await client.usersGet("u1").catch((failure: unknown) => failure);
    expect(err instanceof TypeError).toBe(true);
    expect((err as TypeError).message).toBe("fetch failed 2");
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 500 server error", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(500, { error: "boom" }));
    const client = makeClient(fetch, { maxRetries: 3 });
    const err = asApiError(await client.usersGet("u1").catch((failure: unknown) => failure));
    expect(err.status).toBe(500);
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 404 response", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(404, { error: "missing" }));
    const client = makeClient(fetch, { maxRetries: 3 });
    const err = asApiError(await client.usersGet("u1").catch((failure: unknown) => failure));
    expect(err.status).toBe(404);
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hung request after timeoutMs", async () => {
    const client = makeClient(hangingFetch(), { timeoutMs: 20 });
    const err = await client.usersGet("u1").catch((failure: unknown) => failure);
    expect((err as Error).name).toBe("AbortError");
  });

  test("retries after a timeout and succeeds on the next attempt", async () => {
    let attempts = 0;
    const hanging = hangingFetch();
    const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        return hanging(input, init);
      }
      return jsonResponse(200, { id: "u1" });
    };
    const client = makeClient(impl as typeof globalThis.fetch, { maxRetries: 1, timeoutMs: 20, baseDelayMs: 1 });
    expect(await client.usersGet("u1")).toEqual({ id: "u1" });
    expect(attempts).toBe(2);
  });

  test("passes a fresh, un-aborted AbortSignal to every attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, {}) : jsonResponse(200, {})
    );
    const client = makeClient(fetch, { maxRetries: 1, timeoutMs: 1000 });
    await client.usersGet("u1");
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call.signal instanceof AbortSignal).toBe(true);
      expect(call.signal?.aborted).toBe(false);
    }
    expect(calls[0]?.signal).not.toBe(calls[1]?.signal);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("returns a truncated JSON success body verbatim", async () => {
    const { fetch } = mockTransport(() => textResponse(200, '{"users":[{"id":"u1"'));
    const client = makeClient(fetch);
    const result: unknown = await client.usersList({ domain: "example.com" });
    expect(result).toBe('{"users":[{"id":"u1"');
  });

  test("keeps a malformed error body verbatim on the DirectoryApiError", async () => {
    const { fetch } = mockTransport(() => textResponse(400, "oops{"));
    const client = makeClient(fetch);
    const err = asApiError(await client.usersGet("u1").catch((failure: unknown) => failure));
    expect(err.status).toBe(400);
    expect(err.body).toBe("oops{");
  });

  test("preserves an HTML error page body", async () => {
    const { fetch } = mockTransport(() => textResponse(502, "<html><body>Bad Gateway</body></html>"));
    const client = makeClient(fetch);
    const err = asApiError(await client.usersGet("u1").catch((failure: unknown) => failure));
    expect(err.body).toBe("<html><body>Bad Gateway</body></html>");
    expect(err.message).toContain("HTTP 502");
  });

  test("resolves an empty 204 response as undefined", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.orgunitsDelete("my_customer", "engineering")).resolves.toBeUndefined();
  });

  test("resolves an empty 200 response as undefined", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.usersDelete("u1")).resolves.toBeUndefined();
  });

  test("resolves a literal JSON null body as null, not undefined", async () => {
    const { fetch } = mockTransport(() => textResponse(200, "null"));
    const client = makeClient(fetch);
    const result: unknown = await client.usersGet("u1");
    expect(result).toBeNull();
  });

  test("resolves a whitespace-only body as the raw text", async () => {
    const { fetch } = mockTransport(() => textResponse(200, "   "));
    const client = makeClient(fetch);
    const result: unknown = await client.usersGet("u1");
    expect(result).toBe("   ");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("collapses concurrent refreshes into a single in-flight call", async () => {
    let refreshes = 0;
    const refresh = singleFlightToken(async () => {
      refreshes += 1;
      await delay(5);
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all([refresh(), refresh(), refresh(), refresh()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("a failed refresh rejects every waiter and resets the in-flight state", async () => {
    let attempts = 0;
    const refresh = singleFlightToken(async () => {
      attempts += 1;
      await delay(1);
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-after-failure";
    });
    const settled = await Promise.allSettled([refresh(), refresh(), refresh()]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    await expect(refresh()).resolves.toBe("token-after-failure");
    expect(attempts).toBe(2);
  });

  test("refreshes again for each request once the previous refresh settled", async () => {
    let counter = 0;
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new HardenedDirectoryClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.usersGet("u1");
    await client.usersGet("u2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("concurrent requests share one refresh and all carry its token", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new HardenedDirectoryClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await delay(5);
        return "shared-token";
      },
    });
    await Promise.all([
      client.usersGet("u1"),
      client.usersGet("u2"),
      client.groupsGet("g1"),
      client.customersGet("my_customer"),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer shared-token");
    }
  });

  test("refreshes the token again between retry attempts", async () => {
    let counter = 0;
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: "rate" }, { "Retry-After": "0.01" }) : jsonResponse(200, {})
    );
    const client = new HardenedDirectoryClient({
      fetch,
      maxRetries: 1,
      baseDelayMs: 1,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.usersGet("u1");
    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("omits the Authorization header when no token is available", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new DirectoryClient({
      fetch,
      maxRetries: 0,
      getToken: () => undefined,
    });
    await client.usersGet("u1");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("propagates a getToken rejection out of the request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const failing = new DirectoryClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        throw new Error("token endpoint unavailable");
      },
    });
    await expect(failing.usersGet("u1")).rejects.toThrow("token endpoint unavailable");
    expect(calls).toHaveLength(0);

    const healthy = makeClient(fetch);
    await expect(healthy.usersGet("u1")).resolves.toEqual({});
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("propagates an API error from an MCP tool handler", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { message: "Group not found" } }));
    const client = makeClient(fetch);
    const err = asApiError(await callMcpTool("groups_get", { groupKey: "missing" }, client).catch((e: unknown) => e));
    expect(err.status).toBe(404);
  });

  test("MCP dispatch retries a transient outage through the client", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: "unavailable" }) : jsonResponse(200, { id: "u1" })
    );
    const client = makeClient(fetch, { maxRetries: 1 });
    const result = await callMcpTool("users_get", { userKey: "u1" }, client);
    expect(result).toEqual({ id: "u1" });
    expect(calls).toHaveLength(2);
  });

  test("MCP schema validation rejects an empty path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("users_get", { userKey: "" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("MCP schema validation rejects unknown arguments before dispatch", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("groups_get", { groupKey: "g1", unexpected: true }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});
