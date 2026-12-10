import { describe, expect, test } from "bun:test";
import { ApiError, MySqlClient, TimeoutError, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const RG = "testrg";
const SRV = "mysqltestsvc";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Handler = (request: Recorded, index: number) => Response | Promise<Response>;

function statefulFetch(handler: Handler): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const recorded: Recorded = {
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(recorded);
    return handler(recorded, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("chaos: rate limits and Retry-After backoff", () => {
  test("429 with Retry-After seconds waits before the retry", async () => {
    const { fetch, calls } = statefulFetch((_request, index) =>
      index === 1 ? json({ error: "throttled" }, 429, { "Retry-After": "0.05" }) : json({ value: [] })
    );
    const client = new MySqlClient({ fetch, baseDelayMs: 1, maxDelayMs: 500, maxRetries: 2 });
    const started = Date.now();
    const result = await client.listServers(SUB);
    const elapsed = Date.now() - started;
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });

  test("429 with an HTTP-date Retry-After in the past retries immediately", async () => {
    const past = new Date(Date.now() - 5_000).toUTCString();
    const { fetch, calls } = statefulFetch((_request, index) =>
      index === 1 ? json({ error: "throttled" }, 429, { "Retry-After": past }) : json({ value: [] })
    );
    const client = new MySqlClient({ fetch, baseDelayMs: 1, maxDelayMs: 500, maxRetries: 2 });
    const started = Date.now();
    await client.listServers(SUB);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(400);
  });

  test("429 with a malformed Retry-After falls back to exponential backoff", async () => {
    const { fetch, calls } = statefulFetch((_request, index) =>
      index === 1 ? json({ error: "throttled" }, 429, { "Retry-After": "soon-ish" }) : json({ value: [] })
    );
    const client = new MySqlClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.listServers(SUB);
    expect(calls).toHaveLength(2);
  });

  test("a huge Retry-After is capped by maxDelayMs", async () => {
    const { fetch, calls } = statefulFetch((_request, index) =>
      index === 1 ? json({ error: "throttled" }, 429, { "Retry-After": "3600" }) : json({ value: [] })
    );
    const client = new MySqlClient({ fetch, baseDelayMs: 1, maxDelayMs: 20, maxRetries: 2 });
    const started = Date.now();
    await client.listServers(SUB);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("429 surfaces an ApiError once retries are exhausted", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: { code: "TooManyRequests" } }, 429));
    const client = new MySqlClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServers(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("429 does not retry when maxRetries is zero", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: "throttled" }, 429, { "Retry-After": "0" }));
    const client = new MySqlClient({ fetch, maxRetries: 0 });
    await expect(client.listServers(SUB)).rejects.toThrow("HTTP 429");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: transient gateway outages", () => {
  for (const status of [502, 503, 504]) {
    test(`${status} is retried until the service recovers`, async () => {
      const { fetch, calls } = statefulFetch((_request, index) =>
        index <= 2 ? json({ error: "unavailable" }, status) : json({ value: [{ name: SRV }] })
      );
      const client = new MySqlClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
      const result = await client.listServers(SUB);
      expect(result.value?.[0]?.name).toBe(SRV);
      expect(calls).toHaveLength(3);
    });
  }

  test("a permanent 503 surfaces the parsed error body", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new MySqlClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.getDatabase(SUB, RG, SRV, "db1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(3);
  });

  test("network failures are retried and then succeed", async () => {
    const { fetch, calls } = statefulFetch((_request, index) => {
      if (index === 1) {
        throw new TypeError("socket hang up");
      }
      return json({ value: [] });
    });
    const client = new MySqlClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServers(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("network failures surface the original error once retries are exhausted", async () => {
    const { fetch, calls } = statefulFetch(() => {
      throw new TypeError("connection reset");
    });
    const client = new MySqlClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listServers(SUB)).rejects.toThrow("connection reset");
    expect(calls).toHaveLength(2);
  });

  test("401 without a token provider is not retried", async () => {
    const { fetch, calls } = statefulFetch(() => json({ error: "unauthorized" }, 401));
    const client = new MySqlClient({ fetch, maxRetries: 3, token: "expired" });
    await expect(client.listServers(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging request raises TimeoutError", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted", "AbortError"));
        });
      });
    const client = new MySqlClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    const error = await client.listServers(SUB).catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(5);
    }
  });

  test("a timeout is retried and the next attempt succeeds", async () => {
    const { fetch, calls } = statefulFetch(
      (_request, index) =>
        new Promise<Response>((resolve, reject) => {
          if (index > 1) {
            resolve(json({ value: [] }));
            return;
          }
          setTimeout(() => reject(new DOMException("The operation was aborted", "AbortError")), 50);
        })
    );
    const client = new MySqlClient({ fetch, baseDelayMs: 1, timeoutMs: 5, maxRetries: 1 });
    await expect(client.listServers(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("an already aborted signal short-circuits before any fetch", async () => {
    const { fetch, calls } = statefulFetch(() => json({ value: [] }));
    const controller = new AbortController();
    controller.abort();
    const client = new MySqlClient({ fetch, maxRetries: 3 });
    const error = await client.listServers(SUB, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof DOMException).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("a caller abort during a request is never retried", async () => {
    const controller = new AbortController();
    let invocations = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      invocations += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted", "AbortError"));
        });
        setTimeout(() => controller.abort(), 1);
      });
    };
    const client = new MySqlClient({ fetch: fetchImpl, maxRetries: 3 });
    const error = await client.listServers(SUB, { signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof DOMException).toBe(true);
    expect(invocations).toBe(1);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON on a 200 response is rejected", async () => {
    const { fetch } = statefulFetch(() => text('{"value": [', 200));
    const client = new MySqlClient({ fetch, maxRetries: 0 });
    const error = await client.listServers(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.body).toBe('{"value": [');
    }
  });

  test("truncated JSON on an error response keeps the raw text body", async () => {
    const { fetch } = statefulFetch(() => text("<html>bad gateway", 500));
    const client = new MySqlClient({ fetch, maxRetries: 0 });
    const error = await client.listServers(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>bad gateway");
    }
  });

  test("an empty 204 delete resolves to undefined", async () => {
    const { fetch, calls } = statefulFetch(() => new Response(null, { status: 204 }));
    const client = new MySqlClient({ fetch });
    await expect(client.deleteDatabase(SUB, RG, SRV, "db1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("an empty 200 body resolves to undefined", async () => {
    const { fetch } = statefulFetch(() => new Response("", { status: 200 }));
    const client = new MySqlClient({ fetch });
    await expect(client.restartServer(SUB, RG, SRV)).resolves.toBeUndefined();
  });

  test("a 202 accepted restart with no body resolves to undefined", async () => {
    const { fetch } = statefulFetch(() => new Response(null, { status: 202 }));
    const client = new MySqlClient({ fetch });
    await expect(client.restartServer(SUB, RG, SRV)).resolves.toBeUndefined();
  });

  test("query parameters are URL encoded", async () => {
    const { fetch, calls } = statefulFetch(() => new Response(null, { status: 204 }));
    const client = new MySqlClient({ fetch });
    await client.createRecommendedActionSession(SUB, RG, SRV, "advisor", "db & more");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("databaseName")).toBe("db & more");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent 401 responses trigger exactly one refresh", async () => {
    const gate = deferred<void>();
    let providerCalls = 0;
    const provider = async (): Promise<string> => {
      providerCalls += 1;
      await gate.promise;
      return "fresh-token";
    };
    const { fetch, calls } = statefulFetch((request) =>
      request.headers.get("Authorization") === "Bearer fresh-token"
        ? json({ value: [] })
        : json({ error: "expired" }, 401)
    );
    const client = new MySqlClient({
      fetch,
      token: "stale-token",
      tokenProvider: provider,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const inflight = [1, 2, 3, 4, 5].map(() => client.listServers(SUB));
    await wait(10);
    expect(providerCalls).toBe(1);
    gate.resolve();
    const results = await Promise.all(inflight);
    expect(results).toHaveLength(5);
    expect(results.every((entry) => entry.value !== undefined)).toBe(true);
    expect(calls.filter((call) => call.headers.get("Authorization") === "Bearer fresh-token")).toHaveLength(5);
  });

  test("each expired token generation triggers exactly one refresh", async () => {
    let current = "stale-token";
    let usable = false;
    let providerCalls = 0;
    const provider = async (): Promise<string> => {
      providerCalls += 1;
      current = `token-${providerCalls}`;
      usable = true;
      return current;
    };
    const { fetch } = statefulFetch((request) => {
      const presented = (request.headers.get("Authorization") ?? "").replace("Bearer ", "");
      if (usable && presented === current) {
        usable = false;
        return json({ value: [] });
      }
      return json({ error: "expired" }, 401);
    });
    const client = new MySqlClient({ fetch, token: "stale-token", tokenProvider: provider, baseDelayMs: 1 });
    await client.listServers(SUB);
    await client.listServers(SUB);
    expect(providerCalls).toBe(2);
  });

  test("a failed refresh does not poison the next refresh", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-2";
    };
    const { fetch, calls } = statefulFetch((request) =>
      request.headers.get("Authorization") === "Bearer token-2" ? json({ value: [] }) : json({ error: "expired" }, 401)
    );
    const client = new MySqlClient({
      fetch,
      token: "stale-token",
      tokenProvider: provider,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listServers(SUB)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
    expect(calls[calls.length - 1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("exhausted retries after a 401 surface an ApiError", async () => {
    let providerCalls = 0;
    const provider = async (): Promise<string> => {
      providerCalls += 1;
      return `token-${providerCalls}`;
    };
    const { fetch } = statefulFetch(() => json({ error: "expired" }, 401));
    const client = new MySqlClient({ fetch, token: "stale-token", tokenProvider: provider, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServers(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(providerCalls).toBe(1);
  });

  test("the token provider supplies the initial token when none is configured", async () => {
    let providerCalls = 0;
    const provider = async (): Promise<string> => {
      providerCalls += 1;
      return "token-1";
    };
    const { fetch, calls } = statefulFetch((request) =>
      request.headers.get("Authorization") === "Bearer token-1" ? json({ value: [] }) : json({ error: "expired" }, 401)
    );
    const client = new MySqlClient({ fetch, tokenProvider: provider });
    await client.listServers(SUB);
    expect(providerCalls).toBe(1);
    expect(calls).toHaveLength(1);
  });

  test("a valid static token never invokes the provider", async () => {
    let providerCalls = 0;
    const provider = async (): Promise<string> => {
      providerCalls += 1;
      return "unused";
    };
    const { fetch } = statefulFetch(() => json({ value: [] }));
    const client = new MySqlClient({ fetch, token: "good-token", tokenProvider: provider });
    await client.listServers(SUB);
    expect(providerCalls).toBe(0);
  });

  test("two concurrent refreshes collapse into one provider call", async () => {
    const gate = deferred<void>();
    let providerCalls = 0;
    const provider = async (): Promise<string> => {
      providerCalls += 1;
      await gate.promise;
      return "fresh-token";
    };
    const { fetch } = statefulFetch((request) =>
      request.headers.get("Authorization") === "Bearer fresh-token" ? json({ name: SRV }) : json({ error: "expired" }, 401)
    );
    const client = new MySqlClient({
      fetch,
      token: "stale-token",
      tokenProvider: provider,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const inflight = [client.getServer(SUB, RG, SRV), client.getServer(SUB, RG, SRV)];
    await wait(10);
    expect(providerCalls).toBe(1);
    gate.resolve();
    const results = await Promise.all(inflight);
    expect(results.map((entry) => entry.name)).toEqual([SRV, SRV]);
  });
});

describe("chaos: MCP dispatch under faults", () => {
  test("an MCP tool rides through a transient 503", async () => {
    const { fetch, calls } = statefulFetch((_request, index) =>
      index === 1 ? json({ error: "unavailable" }, 503) : json({ value: [{ name: "op" }] })
    );
    const server = createMcpServer(new MySqlClient({ fetch, baseDelayMs: 1, maxRetries: 2 }));
    const result = await server.callTool("list_servers", { subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
    expect(calls).toHaveLength(2);
  });

  test("an MCP tool reports malformed JSON as an error result", async () => {
    const { fetch } = statefulFetch(() => text("{broken", 200));
    const server = createMcpServer(new MySqlClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("list_databases", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SRV,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("an MCP delete tool maps an empty 204 to a status payload", async () => {
    const { fetch } = statefulFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new MySqlClient({ fetch }));
    const result = await server.callTool("delete_database", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SRV,
      databaseName: "db1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"deleted","databaseName":"db1"}');
  });

  test("an MCP tool reports exhausted 429 retries with the status prefix", async () => {
    const { fetch } = statefulFetch(() => json({ error: "throttled" }, 429, { "Retry-After": "0" }));
    const server = createMcpServer(new MySqlClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("restart_server", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serverName: SRV,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("concurrent MCP tools share a single OAuth refresh", async () => {
    const gate = deferred<void>();
    let providerCalls = 0;
    const provider = async (): Promise<string> => {
      providerCalls += 1;
      await gate.promise;
      return "fresh-token";
    };
    const { fetch } = statefulFetch((request) =>
      request.headers.get("Authorization") === "Bearer fresh-token" ? json({ name: SRV }) : json({ error: "expired" }, 401)
    );
    const server = createMcpServer(
      new MySqlClient({ fetch, token: "stale-token", tokenProvider: provider, baseDelayMs: 1, maxRetries: 2 })
    );
    const inflight = [
      server.callTool("get_server", { subscriptionId: SUB, resourceGroupName: RG, serverName: SRV }),
      server.callTool("list_replicas", { subscriptionId: SUB, resourceGroupName: RG, serverName: SRV }),
    ];
    await wait(10);
    expect(providerCalls).toBe(1);
    gate.resolve();
    const results = await Promise.all(inflight);
    expect(results.every((entry) => entry.isError === undefined)).toBe(true);
  });
});
