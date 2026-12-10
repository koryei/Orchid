import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ConsumptionClient,
  OAuthTokenManager,
  TokenRefreshError,
  backoffDelay,
  tokenRefresher,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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

function failure(status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ error: { code: `Code${status}`, message: "failure" } }), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A fetch that never settles on its own, only when the request is aborted. */
function hangingFetch(counter: { calls: number }): FetchLike {
  return (_input, init) => {
    counter.calls += 1;
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    });
  };
}

function tokenManager(
  refresh: () => Promise<string>,
  now: () => number = () => 0
): OAuthTokenManager {
  return new OAuthTokenManager({ refresh, ttlMs: 1_000, expirySkewMs: 100, now });
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After seconds is capped by maxDelayMs and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? failure(429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxDelayMs: 20, maxRetries: 2 });
    const started = performance.now();
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    const elapsed = performance.now() - started;
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("429 honours a fractional Retry-After hint instead of exponential backoff", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? failure(429, { "Retry-After": "0.1" }) : json({ value: [] })
    );
    const client = new ConsumptionClient({ fetch, baseDelayMs: 5_000, maxDelayMs: 2_000, maxRetries: 1 });
    const started = performance.now();
    await client.operationsList();
    const elapsed = performance.now() - started;
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(80);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("429 reads the x-ms-retry-after-ms diagnostic header", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? failure(429, { "x-ms-retry-after-ms": "5" }) : json({ value: [] })
    );
    const client = new ConsumptionClient({ fetch, baseDelayMs: 5_000, maxDelayMs: 2_000, maxRetries: 1 });
    const started = performance.now();
    await client.operationsList();
    expect(calls).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("429 accepts an HTTP-date Retry-After header", async () => {
    const retryAt = new Date(Date.now() + 60_000).toUTCString();
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? failure(429, { "Retry-After": retryAt }) : json({ value: [] })
    );
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxDelayMs: 20, maxRetries: 1 });
    await client.operationsList();
    expect(calls).toHaveLength(2);
  });

  test("429 exhausts retries and surfaces the parsed ApiError body", async () => {
    const { fetch, calls } = mockFetch(() => failure(429, { "Retry-After": "0" }));
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "Code429", message: "failure" } });
    }
    expect(calls).toHaveLength(3);
  });

  test("502 transient outage is retried and then resolves", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? failure(502, { "Retry-After": "0" }) : json({ value: [{ name: "recovered" }] })
    );
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.marketplacesList({ subscriptionId: "sub-1" });
    expect(result.value?.[0]?.name).toBe("recovered");
    expect(calls).toHaveLength(3);
    expect(calls[0]?.url).toBe(calls[1]?.url ?? "");
    expect(calls[1]?.method).toBe("GET");
  });

  test("503 transient outage is retried and then resolves", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? failure(503, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.budgetsList({ subscriptionId: "sub-1" });
    expect(calls).toHaveLength(2);
  });

  test("504 gateway timeout is retried and reports the Azure diagnostic header", async () => {
    const { fetch, calls } = mockFetch(() =>
      failure(504, { "x-ms-error-occurred": "GatewayTimeout" })
    );
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(calls).toHaveLength(2);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.message).toContain("x-ms-error-occurred=GatewayTimeout");
    }
  });

  test("stateful mock replays 429 then 503 then 200 for a single request", async () => {
    const sequence = [429, 503, 200];
    const { fetch, calls } = mockFetch(() => {
      const status = sequence.shift() ?? 200;
      return status === 200 ? json({ value: [{ name: "ok" }] }) : failure(status, { "Retry-After": "0" });
    });
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.marketplacesList({ subscriptionId: "sub-1" });
    expect(result.value?.[0]?.name).toBe("ok");
    expect(calls).toHaveLength(3);
  });

  test("500 is not retried because only 429/502/503/504 are transient", async () => {
    const { fetch, calls } = mockFetch(() => failure(500));
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("network failures are retried before succeeding", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("fetch failed");
      }
      return json({ value: [] });
    };
    const client = new ConsumptionClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("network failures are rethrown once retries are exhausted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new TypeError("fetch failed");
    };
    const client = new ConsumptionClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof TypeError).toBe(true);
  });

  test("exponential backoff grows and is capped", () => {
    expect(backoffDelay(10, 0)).toBe(10);
    expect(backoffDelay(10, 1)).toBe(20);
    expect(backoffDelay(10, 2)).toBe(40);
    expect(backoffDelay(10, 40)).toBe(2_000);
    expect(backoffDelay(10, 2, 25)).toBe(25);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout rejects with a status 0 ApiError", async () => {
    const counter = { calls: 0 };
    const client = new ConsumptionClient({
      fetch: hangingFetch(counter),
      timeoutMs: 10,
      maxRetries: 2,
    });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(0);
      expect(error.message).toContain("timed out after 10ms");
    }
  });

  test("timeouts are not retried because the per-attempt budget already elapsed", async () => {
    const counter = { calls: 0 };
    const client = new ConsumptionClient({
      fetch: hangingFetch(counter),
      timeoutMs: 5,
      maxRetries: 3,
    });
    await client.operationsList().catch(() => undefined);
    expect(counter.calls).toBe(1);
  });

  test("a caller signal that is already aborted never reaches fetch", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList({ signal: controller.signal }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(0);
      expect(error.message).toContain("aborted by caller");
    }
    expect(calls).toHaveLength(0);
  });

  test("a caller signal aborted mid-flight rejects the request", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => {
      setTimeout(() => controller.abort(), 0);
      return new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    });
    const client = new ConsumptionClient({ fetch, timeoutMs: 1_000, maxRetries: 0 });
    const error = await client.operationsList({ signal: controller.signal }).catch((err: unknown) => err);
    expect(calls).toHaveLength(1);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("aborted by caller");
    }
  });

  test("aborting one request does not cancel a concurrent sibling", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch((url) => {
      if (url.pathname.endsWith("/operations")) {
        setTimeout(() => controller.abort(), 0);
        return new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        });
      }
      return json({ value: [{ name: "sibling" }] });
    });
    const client = new ConsumptionClient({ fetch, timeoutMs: 1_000, maxRetries: 0 });
    const [aborted, sibling] = await Promise.all([
      client.operationsList({ signal: controller.signal }).catch((err: unknown) => err),
      client.marketplacesList({ subscriptionId: "sub-1" }),
    ]);
    expect(aborted instanceof ApiError).toBe(true);
    expect(sibling.value?.[0]?.name).toBe("sibling");
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response raises ApiError with the raw body", async () => {
    const { fetch } = mockFetch(() => new Response("{oops", { status: 200 }));
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{oops");
    }
  });

  test("empty 204 responses resolve to undefined without parsing", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ConsumptionClient({ fetch });
    const result = await client.budgetsGet({ subscriptionId: "sub-1", budgetName: "b1" });
    expect(result).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("empty 200 bodies resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new ConsumptionClient({ fetch });
    expect(await client.costTagsGet({ billingAccountId: "12345" })).toBeUndefined();
  });

  test("a DELETE 404 is not retried and surfaces ApiError", async () => {
    const { fetch, calls } = mockFetch(() => failure(404));
    const client = new ConsumptionClient({ fetch, maxRetries: 3 });
    const error = await client
      .budgetsDelete({ subscriptionId: "sub-1", budgetName: "b1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("non-JSON error bodies are preserved verbatim", async () => {
    const { fetch } = mockFetch(() => new Response("<html>bad gateway</html>", { status: 502 }));
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });
});

describe("chaos: OAuth refresh races", () => {
  test("25 concurrent requests share exactly one refresh (single-flight)", async () => {
    let refreshCalls = 0;
    const manager = tokenManager(async () => {
      refreshCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "token-1";
    });
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch, tokenManager: manager });
    await Promise.all(Array.from({ length: 25 }, () => client.operationsList()));
    expect(refreshCalls).toBe(1);
    expect(calls).toHaveLength(25);
    expect(calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
  });

  test("a failed refresh is shared by the burst and retried by the next caller", async () => {
    let attempts = 0;
    const manager = tokenManager(async () => {
      attempts += 1;
      throw new Error("invalid_grant");
    });
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch, tokenManager: manager, maxRetries: 0 });
    const errors = await Promise.all(
      Array.from({ length: 5 }, () => client.operationsList().catch((err: unknown) => err))
    );
    expect(attempts).toBe(1);
    expect(errors.every((error) => error instanceof TokenRefreshError)).toBe(true);
    const first = errors[0];
    if (first instanceof TokenRefreshError) {
      expect(first.message).toContain("OAuth token refresh failed");
      expect(first.cause instanceof Error).toBe(true);
    }
    await client.operationsList().catch(() => undefined);
    expect(attempts).toBe(2);
  });

  test("refresh errors are not retried by the HTTP retry loop", async () => {
    let attempts = 0;
    const manager = tokenManager(async () => {
      attempts += 1;
      throw new Error("network down");
    });
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch, tokenManager: manager, maxRetries: 3, baseDelayMs: 1 });
    await client.operationsList().catch(() => undefined);
    expect(attempts).toBe(1);
    expect(calls).toHaveLength(0);
  });

  test("a cached token is reused until the expiry skew is reached", async () => {
    let clock = 0;
    let refreshCalls = 0;
    const manager = new OAuthTokenManager({
      refresh: async () => {
        refreshCalls += 1;
        return `token-${refreshCalls}`;
      },
      ttlMs: 1_000,
      expirySkewMs: 100,
      now: () => clock,
    });
    expect(await manager.getToken()).toBe("token-1");
    clock = 500;
    expect(manager.expired).toBe(false);
    expect(await manager.getToken()).toBe("token-1");
    expect(refreshCalls).toBe(1);
    clock = 950;
    expect(manager.expired).toBe(true);
    expect(await manager.getToken()).toBe("token-2");
    expect(refreshCalls).toBe(2);
  });

  test("seeded tokens skip the refresh callback", async () => {
    let refreshCalls = 0;
    const manager = tokenManager(async () => {
      refreshCalls += 1;
      return "fresh";
    });
    manager.seed("seeded", 10_000);
    expect(await manager.getToken()).toBe("seeded");
    expect(refreshCalls).toBe(0);
  });

  test("tokenRefresher adapts a sync provider and rejects empty tokens", async () => {
    const refresher = tokenRefresher(() => "sync-token");
    expect(await refresher()).toBe("sync-token");
    const empty = tokenRefresher(() => "");
    await expect(empty()).rejects.toThrow("empty token");
  });

  test("CRLF in an OAuth token is scrubbed instead of injecting headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch, accessToken: "abc\r\nX-Evil: 1" });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc X-Evil: 1");
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool reports timeout errors with a status prefix", async () => {
    const counter = { calls: 0 };
    const tools = createMcpTools(new ConsumptionClient({ fetch: hangingFetch(counter), timeoutMs: 5 }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out after 5ms");
  });

  test("MCP tool reports malformed JSON as an error result", async () => {
    const { fetch } = mockFetch(() => new Response("{broken", { status: 200 }));
    const server = createMcpServer(new ConsumptionClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("marketplaces_list", { subscriptionId: "sub-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("200: Malformed JSON response");
  });

  test("MCP tool serialises an empty 204 as null", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const result = await server.callTool("budgets_delete", { subscriptionId: "sub-1", budgetName: "b1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("MCP tool surfaces an exhausted 429 with its status code", async () => {
    const { fetch } = mockFetch(() => failure(429, { "Retry-After": "0" }));
    const server = createMcpServer(new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("usage_details_list", { subscriptionId: "sub-1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP strict schemas reject unknown keys before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new ConsumptionClient({ fetch }));
    const result = await server.callTool("operations_list", { apiVersion: "2018-03-31", extra: true });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(calls).toHaveLength(0);
  });

  test("MCP server rejects unknown tools without throwing", async () => {
    const server = createMcpServer(new ConsumptionClient());
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: nope");
  });
});

describe("chaos: stateful mocks and payload integrity", () => {
  test("a caller abort during the 429 backoff stops further attempts", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => {
      setTimeout(() => controller.abort(), 0);
      return failure(429, { "Retry-After": "0.05" });
    });
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.operationsList({ signal: controller.signal }).catch((err: unknown) => err);
    expect(calls).toHaveLength(1);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(0);
      expect(error.message).toContain("aborted by caller");
    }
  });

  test("a Retry-After hint larger than maxDelayMs is capped", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? failure(429, { "Retry-After": "30" }) : json({ value: [] })
    );
    const client = new ConsumptionClient({ fetch, baseDelayMs: 1, maxDelayMs: 25, maxRetries: 1 });
    const started = performance.now();
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("a truncated ReadableStream body is reported as malformed JSON", async () => {
    const { fetch } = mockFetch(() => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"value": [{"id": "a"'));
          controller.close();
        },
      });
      return new Response(stream, { status: 200 });
    });
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("a JSON body split across stream chunks is reassembled", async () => {
    const chunks = ['{"value":', ' [{"name":', ' "chunked"}]}'];
    const { fetch } = mockFetch(() => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          for (const chunk of chunks) {
            controller.enqueue(new TextEncoder().encode(chunk));
          }
          controller.close();
        },
      });
      return new Response(stream, { status: 200 });
    });
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("chunked");
  });

  test("__proto__ keys in a response never pollute Object.prototype", async () => {
    const { fetch } = mockFetch(
      () => new Response('{"value": [], "__proto__": {"polluted": true}}', { status: 200 })
    );
    const client = new ConsumptionClient({ fetch, maxRetries: 0 });
    const result = await client.operationsList();
    expect(result.value).toEqual([]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("path traversal segments are percent-encoded instead of escaping the base path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch });
    await client.marketplacesList({ subscriptionId: "../../admin" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/..%2F..%2Fadmin/providers/Microsoft.Consumption/marketplaces"
    );
  });

  test("cursor drift: the nextLink skiptoken drives the following page", async () => {
    const pages: Record<string, { nextLink?: string; value?: { name: string }[] }> = {
      "": { nextLink: "https://management.azure.com/x?$skiptoken=page2", value: [{ name: "p1" }] },
      page2: { value: [{ name: "p2" }] },
    };
    const { fetch, calls } = mockFetch((url) => json(pages[url.searchParams.get("$skiptoken") ?? ""]));
    const client = new ConsumptionClient({ fetch });
    const first = await client.marketplacesList({ subscriptionId: "sub-1" });
    const token = new URL(first.nextLink ?? "").searchParams.get("$skiptoken") ?? "";
    const second = await client.marketplacesList({ subscriptionId: "sub-1", skiptoken: token });
    expect(first.value?.[0]?.name).toBe("p1");
    expect(second.value?.[0]?.name).toBe("p2");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$skiptoken")).toBe("page2");
  });
});

describe("chaos: OAuth refresh under a second expiry window", () => {
  test("a burst after expiry performs exactly one additional refresh", async () => {
    let clock = 0;
    const manager = new OAuthTokenManager({
      refresh: async () => {
        await new Promise((resolve) => setTimeout(resolve, 1));
        return `token-${clock}`;
      },
      ttlMs: 1_000,
      expirySkewMs: 100,
      now: () => clock,
    });
    expect(await manager.getToken()).toBe("token-0");
    expect(manager.refreshCalls).toBe(1);
    clock = 950;
    const tokens = await Promise.all(Array.from({ length: 10 }, () => manager.getToken()));
    expect(manager.refreshCalls).toBe(2);
    expect(new Set(tokens).size).toBe(1);
    clock = 1_800;
    expect(await manager.getToken()).toBe("token-950");
    expect(manager.refreshCalls).toBe(2);
  });

  test("a manager without a token reports expired before the first refresh", () => {
    const manager = tokenManager(async () => "fresh");
    expect(manager.expired).toBe(true);
    expect(manager.refreshCalls).toBe(0);
  });
});

describe("chaos: MCP dispatch recovery", () => {
  test("MCP tool retries a 502 and returns the recovered payload", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? failure(502, { "Retry-After": "0" }) : json({ value: [{ name: "mcp-recovered" }] })
    );
    const server = createMcpServer(new ConsumptionClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("marketplaces_list", { subscriptionId: "sub-1" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { value?: { name?: string }[] };
    expect(payload.value?.[0]?.name).toBe("mcp-recovered");
    expect(calls).toHaveLength(2);
  });
});
