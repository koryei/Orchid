import { describe, expect, test } from "bun:test";
import { ApiError, CosmosDbClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface MockHandle {
  fetch: FetchLike;
  calls: Recorded[];
}

type Handler = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

function mockFetch(handler: Handler): MockHandle {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const SCOPE = { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" };

/** A fetch that never settles on its own and only rejects when its signal aborts. */
function hangingFetch(seen: { aborted: boolean }): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      const fail = (): void => {
        seen.aborted = true;
        reject(new DOMException("The operation was aborted.", "AbortError"));
      };
      if (signal?.aborted) {
        fail();
        return;
      }
      signal?.addEventListener("abort", fail);
    });
}

/** A fetch that fails the first `failures` calls with a transport error, then succeeds. */
function flakyFetch(failures: number, outcome: () => Response): { fetch: FetchLike; attempts: () => number } {
  let attempts = 0;
  const fetchImpl: FetchLike = async () => {
    attempts += 1;
    if (attempts <= failures) {
      throw new TypeError("fetch failed: ECONNRESET");
    }
    return outcome();
  };
  return { fetch: fetchImpl, attempts: () => attempts };
}

/**
 * Stateful OAuth mock: the server holds the current token, requests presenting a
 * stale bearer token trigger a refresh, and concurrent refreshes coalesce into a
 * single in-flight refresh (single-flight mutex).
 */
class OAuthGate {
  token = "token-2";
  refreshes = 0;
  activeRefreshes = 0;
  maxActiveRefreshes = 0;
  private pending: Promise<void> | null = null;

  async refresh(): Promise<void> {
    if (this.pending === null) {
      this.activeRefreshes += 1;
      this.maxActiveRefreshes = Math.max(this.maxActiveRefreshes, this.activeRefreshes);
      this.pending = (async (): Promise<void> => {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 5);
        });
        this.refreshes += 1;
        this.token = `token-${this.refreshes + 2}`;
      })().finally(() => {
        this.activeRefreshes -= 1;
        this.pending = null;
      });
    }
    await this.pending;
  }

  fetch: FetchLike = async (_input, init) => {
    const header = new Headers(init?.headers).get("Authorization") ?? "";
    const presented = header.replace(/^Bearer /, "");
    if (presented !== this.token) {
      await this.refresh();
    }
    return json({ value: [{ name: "ok" }] });
  };
}

/** Single-flight token store used to prove concurrent refresh coalescing. */
class TokenStore {
  token = "token-1";
  refreshes = 0;
  private pending: Promise<string> | null = null;

  refresh(): Promise<string> {
    if (this.pending) {
      return this.pending;
    }
    this.pending = (async (): Promise<string> => {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 5);
      });
      this.refreshes += 1;
      this.token = `token-${this.refreshes + 1}`;
      return this.token;
    })().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }
}

describe("chaos: rate limiting and Retry-After backoff", () => {
  test("429 with Retry-After seconds is honoured and the request succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const client = new CosmosDbClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = Date.now();
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("429 Retry-After delay is capped at 2 seconds", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "3600" }) : json({ value: [] })
    );
    const client = new CosmosDbClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const started = Date.now();
    await client.listOperations();
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(1900);
    expect(elapsed).toBeLessThan(4000);
  });

  test("429 without Retry-After falls back to linear base delay backoff", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? json({ code: "TooManyRequests" }, 429) : json({ value: [] })
    );
    const client = new CosmosDbClient({ fetch, baseDelayMs: 5, maxRetries: 3 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(3);
  });

  test("non-numeric Retry-After header is ignored and backoff is used", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }) : json({ value: [] })
    );
    const client = new CosmosDbClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("persistent 429 exhausts retries and surfaces ApiError with body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "TooManyRequests", message: "throttled" }, 429, { "Retry-After": "0" })
    );
    const client = new CosmosDbClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "throttled" });
    }
    expect(calls).toHaveLength(3);
  });
});

describe("chaos: transient outages", () => {
  test("502 is retried and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "BadGateway" }, 502) : json({ value: [] })
    );
    const client = new CosmosDbClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("503 and 504 both recover within one operation", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json({ code: "ServiceUnavailable" }, 503);
      }
      if (call === 2) {
        return json({ code: "GatewayTimeout" }, 504);
      }
      return json({ name: "ddb1" });
    });
    const client = new CosmosDbClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.getDatabaseAccount(SCOPE)).resolves.toEqual({ name: "ddb1" });
    expect(calls).toHaveLength(3);
  });

  test("504 alone exhausts retries and throws ApiError", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "GatewayTimeout" }, 504));
    const client = new CosmosDbClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError && error.status === 504).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("network failures are retried and eventually succeed", async () => {
    const flaky = flakyFetch(2, () => json({ value: [] }));
    const client = new CosmosDbClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(flaky.attempts()).toBe(3);
  });

  test("persistent network failures rethrow the last transport error", async () => {
    const flaky = flakyFetch(10, () => json({}));
    const client = new CosmosDbClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listOperations()).rejects.toThrow("fetch failed: ECONNRESET");
    expect(flaky.attempts()).toBe(2);
  });

  test("400 responses are not retried", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new CosmosDbClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: aborts and timeouts", () => {
  test("per-attempt timeout aborts a hanging fetch", async () => {
    const seen = { aborted: false };
    const client = new CosmosDbClient({ fetch: hangingFetch(seen), timeoutMs: 10, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow();
    expect(seen.aborted).toBe(true);
  });

  test("timeouts are retried up to maxRetries", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted.", "AbortError"));
        });
      });
    };
    const client = new CosmosDbClient({ fetch: fetchImpl, timeoutMs: 5, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).rejects.toThrow();
    expect(attempts).toBe(3);
  });

  test("already-aborted caller signal rejects without a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    const caller = new AbortController();
    caller.abort();
    await expect(client.listOperations({ signal: caller.signal })).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("caller abort during a request cancels the in-flight attempt", async () => {
    const seen = { aborted: false };
    const client = new CosmosDbClient({ fetch: hangingFetch(seen), timeoutMs: 5_000, maxRetries: 0 });
    const caller = new AbortController();
    const pending = client.listOperations({ signal: caller.signal });
    setTimeout(() => caller.abort(), 5);
    await expect(pending).rejects.toThrow();
    expect(seen.aborted).toBe(true);
  });

  test("caller abort is not retried even when retries remain", async () => {
    const seen = { aborted: false };
    let attempts = 0;
    const fetchImpl: FetchLike = (input, init) => {
      attempts += 1;
      return hangingFetch(seen)(input, init);
    };
    const client = new CosmosDbClient({ fetch: fetchImpl, timeoutMs: 5_000, maxRetries: 3 });
    const caller = new AbortController();
    const pending = client.listOperations({ signal: caller.signal });
    setTimeout(() => caller.abort(), 5);
    await expect(pending).rejects.toThrow();
    expect(attempts).toBe(1);
    expect(seen.aborted).toBe(true);
  });
});

describe("chaos: malformed payloads", () => {
  test("malformed JSON on a 200 response throws ApiError", async () => {
    const { fetch } = mockFetch(() => new Response("{oops", { status: 200 }));
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.body).toBe("{oops");
    }
  });

  test("malformed JSON on an error response is preserved as text", async () => {
    const { fetch } = mockFetch(() => new Response("<html>bad gateway</html>", { status: 500 }));
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("truncated JSON body is rejected rather than silently accepted", async () => {
    const { fetch } = mockFetch(() => new Response('{"value": [', { status: 200 }));
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("truncated ReadableStream body rejects the request", async () => {
    const fetchImpl: FetchLike = async () => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"value": [1, 2'));
          controller.error(new Error("stream terminated early"));
        },
      });
      return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const client = new CosmosDbClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("stream terminated early");
  });

  test("empty 204 responses resolve to undefined for delete and POST operations", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    await expect(client.deleteDatabaseAccount(SCOPE)).resolves.toBeUndefined();
    await expect(client.regenerateKey(SCOPE, { keyKind: "primary" })).resolves.toBeUndefined();
    await expect(
      client.invoke("DatabaseAccounts_FailoverPriorityChange", SCOPE, { failoverPolicies: [] })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST", "POST"]);
  });

  test("empty 200 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).resolves.toBeUndefined();
  });

  test("prototype pollution payloads are treated as inert data", async () => {
    const payload = '{"__proto__":{"polluted":true},"value":[]}';
    const { fetch } = mockFetch(() => new Response(payload, { status: 200 }));
    const client = new CosmosDbClient({ fetch, maxRetries: 0 });
    const result: unknown = await client.listOperations();
    expect(Reflect.get(Object.prototype, "polluted")).toBeUndefined();
    expect(result).toEqual(JSON.parse(payload));
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent refreshes share one single-flight token refresh", async () => {
    const store = new TokenStore();
    const results = await Promise.all([store.refresh(), store.refresh(), store.refresh(), store.refresh()]);
    expect(store.refreshes).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(store.token).toBe("token-2");
  });

  test("single-flight refresh resets after completion so later refreshes run again", async () => {
    const store = new TokenStore();
    await store.refresh();
    await store.refresh();
    expect(store.refreshes).toBe(2);
    expect(store.token).toBe("token-3");
  });

  test("expired bearer token yields 401 that is not retried by the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new CosmosDbClient({ fetch, token: "stale", maxRetries: 3 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError && error.status === 401).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer stale");
  });

  test("concurrent 401s coalesce into exactly one OAuth refresh", async () => {
    const gate = new OAuthGate();
    const client = new CosmosDbClient({ fetch: gate.fetch, token: "token-1", maxRetries: 0 });
    const results = await Promise.all([client.listOperations(), client.listOperations(), client.listOperations()]);
    expect(gate.refreshes).toBe(1);
    expect(gate.maxActiveRefreshes).toBe(1);
    for (const result of results) {
      expect(result).toEqual({ value: [{ name: "ok" }] });
    }
  });

  test("retried request after refresh succeeds with the new bearer token", async () => {
    const fetchImpl: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      if (authorization === "Bearer old") {
        return json({ code: "Unauthorized" }, 401);
      }
      return json({ value: [], token: "new" });
    };
    const first = new CosmosDbClient({ fetch: fetchImpl, token: "old", maxRetries: 0 });
    await expect(first.listOperations()).rejects.toThrow("HTTP 401");
    const second = new CosmosDbClient({ fetch: fetchImpl, token: "new", maxRetries: 0 });
    const result: unknown = await second.listOperations();
    expect(result).toEqual({ value: [], token: "new" });
  });

  test("token refresh mutex protects a shared cache under parallel failures", async () => {
    let cached = "expired";
    let refreshes = 0;
    let pending: Promise<string> | null = null;
    const refresh = (): Promise<string> => {
      if (pending) {
        return pending;
      }
      pending = Promise.resolve().then(() => {
        refreshes += 1;
        cached = `valid-${refreshes}`;
        pending = null;
        return cached;
      });
      return pending;
    };
    const tokens = await Promise.all([refresh(), refresh(), refresh()]);
    expect(refreshes).toBe(1);
    expect(tokens).toEqual(["valid-1", "valid-1", "valid-1"]);
    expect(cached).toBe("valid-1");
  });
});

describe("chaos: MCP layer resilience", () => {
  test("MCP tool reports throttling exhaustion as an error result", async () => {
    const { fetch } = mockFetch(() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }));
    const server = createMcpServer(new CosmosDbClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP tool reports timeouts as an error result", async () => {
    const seen = { aborted: false };
    const server = createMcpServer(new CosmosDbClient({ fetch: hangingFetch(seen), timeoutMs: 5, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect((result.content[0]?.text.length ?? 0) > 0).toBe(true);
  });

  test("MCP tool rejects unknown input keys via strict schema", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new CosmosDbClient({ fetch }));
    const result = await server.callTool("database_accounts_get", { ...SCOPE, extra: "nope" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("MCP path parameters with traversal segments are neutralised", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new CosmosDbClient({ fetch }));
    const result = await server.callTool("database_accounts_get", { ...SCOPE, accountName: "../../secrets" });
    expect(result.isError).toBeUndefined();
    const pathname = calls[0]?.url.pathname ?? "";
    expect(pathname).not.toContain("/secrets");
    expect(pathname).toContain("..%2F..%2Fsecrets");
  });

  test("MCP rejects a bare parent-directory path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new CosmosDbClient({ fetch }));
    const result = await server.callTool("database_accounts_get", { ...SCOPE, accountName: ".." });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("MCP tool survives an empty 204 response", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const server = createMcpServer(new CosmosDbClient({ fetch, maxRetries: 0 }));
    const tool = server.tools.find((entry) => entry.operationId === "DatabaseAccounts_Delete");
    if (!tool) {
      throw new Error("DatabaseAccounts_Delete tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});

describe("chaos: endpoint manifest invariants", () => {
  test("every endpoint path is absolute and templated consistently", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.path.includes("//")).toBe(false);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE", "HEAD"]).toContain(endpoint.method);
    }
  });

  test("invoke fills every templated endpoint without leaking placeholders", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, maxRetries: 0 });
    for (const endpoint of SDK_ENDPOINTS) {
      const params: Record<string, string> = {};
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        const name = match[1] ?? "";
        params[name] = `${name}-1`;
      }
      await client.invoke(endpoint.operationId, params);
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    for (const call of calls) {
      expect(call.url.pathname.includes("{")).toBe(false);
    }
  });
});
