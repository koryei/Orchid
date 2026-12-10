import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ConsumptionClient,
  type Budget,
  type FetchLike,
  type OperationListResult,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "MYDEVTESTRG";
const BUDGET_NAME = "ChaosBudget";

const OPERATIONS_PAYLOAD: OperationListResult = {
  value: [{ name: "Microsoft.Consumption/operations/read" }],
};

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly authorization: string | null;
  readonly body: string | undefined;
}

interface MockResult {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

function mockFetch(handler: (call: number, url: URL, init: RequestInit | undefined) => Response | Promise<Response>): MockResult {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length, url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function recordingSleep(): { sleep: (ms: number) => Promise<void>; delays: number[] } {
  const delays: number[] = [];
  return {
    delays,
    sleep: (ms: number) => {
      delays.push(ms);
      return Promise.resolve();
    },
  };
}

function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        reject(new Error("missing abort signal"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("aborted by signal")), { once: true });
    });
}

describe("chaos: rate limiting (429) and Retry-After backoff", () => {
  test("429 honours a numeric Retry-After header as seconds", async () => {
    const mock = mockFetch((call) => (call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "2" }) : json(OPERATIONS_PAYLOAD)));
    const { sleep, delays } = recordingSleep();
    const client = new ConsumptionClient({ fetch: mock.fetch, sleep, maxRetries: 2, baseDelayMs: 10 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS_PAYLOAD);
    expect(delays).toEqual([2000]);
    expect(mock.calls).toHaveLength(2);
  });

  test("429 without Retry-After uses exponential backoff per attempt", async () => {
    const mock = mockFetch(() => json({ message: "slow down" }, 429));
    const { sleep, delays } = recordingSleep();
    const client = new ConsumptionClient({ fetch: mock.fetch, sleep, maxRetries: 2, baseDelayMs: 25 });
    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(delays).toEqual([25, 50]);
    expect(mock.calls).toHaveLength(3);
  });

  test("Retry-After is clamped to maxRetryDelayMs", async () => {
    const mock = mockFetch((call) => (call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "3600" }) : json(OPERATIONS_PAYLOAD)));
    const { sleep, delays } = recordingSleep();
    const client = new ConsumptionClient({
      fetch: mock.fetch,
      sleep,
      maxRetries: 1,
      maxRetryDelayMs: 750,
    });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS_PAYLOAD);
    expect(delays).toEqual([750]);
  });

  test("Retry-After as an HTTP date falls back to backoff instead of NaN", async () => {
    const mock = mockFetch((call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "Wed, 21 Oct 2015 07:28:00 GMT" }) : json(OPERATIONS_PAYLOAD)
    );
    const { sleep, delays } = recordingSleep();
    const client = new ConsumptionClient({ fetch: mock.fetch, sleep, maxRetries: 1, baseDelayMs: 5 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS_PAYLOAD);
    expect(delays).toEqual([5]);
    expect(delays.every((delay) => Number.isFinite(delay) && delay > 0)).toBe(true);
  });

  test("exhausted 429 retries surface ApiError with the parsed body", async () => {
    const mock = mockFetch(() => json({ code: "TooManyRequests", message: "quota" }, 429));
    const { sleep } = recordingSleep();
    const client = new ConsumptionClient({ fetch: mock.fetch, sleep, maxRetries: 1 });
    const error = await client.listBudgets(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests", message: "quota" });
    }
  });
});

describe("chaos: transient 5xx outages", () => {
  test("502 is retried and then succeeds", async () => {
    const mock = mockFetch((call) => (call === 1 ? json({ message: "bad gateway" }, 502) : json(OPERATIONS_PAYLOAD)));
    const client = new ConsumptionClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS_PAYLOAD);
    expect(mock.calls).toHaveLength(2);
  });

  test("503 is retried twice before succeeding", async () => {
    const mock = mockFetch((call) =>
      call <= 2 ? json({ message: "unavailable" }, 503) : json({ value: [{ name: BUDGET_NAME }] })
    );
    const client = new ConsumptionClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listBudgets(SUBSCRIPTION)).resolves.toEqual({ value: [{ name: BUDGET_NAME }] });
    expect(mock.calls).toHaveLength(3);
  });

  test("504 exhausted raises ApiError with status and body", async () => {
    const mock = mockFetch(() => json({ message: "gateway timeout" }, 504));
    const client = new ConsumptionClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
      expect(error.body).toEqual({ message: "gateway timeout" });
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("500 is a hard failure and is never retried", async () => {
    const mock = mockFetch(() => json({ message: "boom" }, 500));
    const client = new ConsumptionClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls).toHaveLength(1);
  });

  test("429 then 502 then success retries through mixed transient failures", async () => {
    const mock = mockFetch((call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "1" }) : call === 2 ? json({ message: "down" }, 502) : json(OPERATIONS_PAYLOAD)
    );
    const { sleep, delays } = recordingSleep();
    const client = new ConsumptionClient({ fetch: mock.fetch, sleep, maxRetries: 2, baseDelayMs: 3 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS_PAYLOAD);
    expect(mock.calls).toHaveLength(3);
    expect(delays).toEqual([1000, 6]);
  });
});

describe("chaos: AbortController timeouts and cancellation", () => {
  test("a stalled request times out and reports the timeout", async () => {
    const client = new ConsumptionClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Request timed out after 5ms");
  });

  test("caller abort cancels the in-flight request", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        setTimeout(() => controller.abort(), 1);
      });
    const client = new ConsumptionClient({ fetch: fetchImpl, timeoutMs: 5000, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("Request aborted");
  });

  test("an already aborted signal never reaches fetch", async () => {
    const mock = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const controller = new AbortController();
    controller.abort();
    const client = new ConsumptionClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("Request aborted");
    expect(mock.calls).toHaveLength(0);
  });

  test("timeout is not retried endlessly: each attempt has its own timer", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        attempts += 1;
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new ConsumptionClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listOperations()).rejects.toThrow("Request timed out");
    expect(attempts).toBe(3);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 raises ApiError with the raw text", async () => {
    const mock = mockFetch(() => new Response('{"value": [', { status: 200 }));
    const client = new ConsumptionClient({ fetch: mock.fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe('{"value": [');
    }
  });

  test("malformed JSON on a 503 is retried, then kept as text in the error body", async () => {
    const mock = mockFetch(() => new Response("<html>unavailable</html>", { status: 503 }));
    const client = new ConsumptionClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("<html>unavailable</html>");
    }
    expect(mock.calls).toHaveLength(2);
  });

  test("empty 204 delete responses resolve to undefined", async () => {
    const mock = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ConsumptionClient({ fetch: mock.fetch });
    await expect(client.deleteBudget(SUBSCRIPTION, BUDGET_NAME)).resolves.toBeUndefined();
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("empty 200 bodies resolve to undefined instead of throwing", async () => {
    const mock = mockFetch(() => new Response("", { status: 200 }));
    const client = new ConsumptionClient({ fetch: mock.fetch });
    await expect(client.listOperations()).resolves.toBeUndefined();
  });

  test("truncated JSON stream chunks surface as a malformed payload error", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('{"value": [{"name": "tru'));
        controller.close();
      },
    });
    const mock = mockFetch(() => new Response(stream, { status: 200 }));
    const client = new ConsumptionClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });
});

describe("chaos: OAuth refresh race (single-flight)", () => {
  test("concurrent 401 responses trigger exactly one refresh", async () => {
    let refreshes = 0;
    let currentToken = "stale";
    const mock = mockFetch((_call, _url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer fresh") {
        return json(OPERATIONS_PAYLOAD);
      }
      return json({ message: "expired" }, 401);
    });
    const client = new ConsumptionClient({
      fetch: mock.fetch,
      oauth: {
        token: currentToken,
        refresh: async () => {
          refreshes += 1;
          await Promise.resolve();
          currentToken = "fresh";
          return currentToken;
        },
      },
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const results = await Promise.all([
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
    ]);
    expect(refreshes).toBe(1);
    expect(results).toHaveLength(5);
    for (const result of results) {
      expect(result).toEqual(OPERATIONS_PAYLOAD);
    }
    expect(client.currentToken).toBe("fresh");
    expect(mock.calls.filter((call) => call.authorization === "Bearer fresh")).toHaveLength(5);
  });

  test("a 401 without a configured refresh surfaces ApiError 401", async () => {
    const mock = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new ConsumptionClient({ fetch: mock.fetch, maxRetries: 2, token: "expired" });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(mock.calls).toHaveLength(1);
  });

  test("a failing refresh is surfaced and the mutex is released for the next call", async () => {
    let refreshes = 0;
    const mock = mockFetch((_call, _url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer second" ? json(OPERATIONS_PAYLOAD) : json({ message: "expired" }, 401);
    });
    const client = new ConsumptionClient({
      fetch: mock.fetch,
      oauth: {
        token: "first",
        refresh: async () => {
          refreshes += 1;
          if (refreshes === 1) {
            throw new Error("identity provider unavailable");
          }
          return "second";
        },
      },
      maxRetries: 2,
      baseDelayMs: 1,
    });
    await expect(client.listOperations()).rejects.toThrow("identity provider unavailable");
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS_PAYLOAD);
    expect(refreshes).toBe(2);
    expect(client.currentToken).toBe("second");
  });

  test("an empty refreshed token is rejected", async () => {
    const mock = mockFetch(() => json({ message: "expired" }, 401));
    const client = new ConsumptionClient({
      fetch: mock.fetch,
      oauth: { token: "first", refresh: async () => "" },
      maxRetries: 1,
      baseDelayMs: 1,
    });
    await expect(client.listOperations()).rejects.toThrow("OAuth refresh returned an empty token");
  });

  test("racing refresh callers all observe the same resolved token", async () => {
    let refreshes = 0;
    const client = new ConsumptionClient({
      fetch: mockFetch(() => json(OPERATIONS_PAYLOAD)).fetch,
      oauth: {
        refresh: async () => {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 2));
          return `token-${refreshes}`;
        },
      },
    });
    const tokens = await Promise.all([
      client.refreshAccessToken(),
      client.refreshAccessToken(),
      client.refreshAccessToken(),
    ]);
    expect(refreshes).toBe(1);
    expect(tokens).toEqual(["token-1", "token-1", "token-1"]);
  });

  test("refreshAccessToken without a refresh function throws", async () => {
    const client = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.refreshAccessToken()).rejects.toThrow("No OAuth refresh function configured");
  });
});

describe("chaos: transport edge cases", () => {
  test("network errors are retried before succeeding", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls === 1) {
        throw new TypeError("connection reset");
      }
      return json(OPERATIONS_PAYLOAD);
    };
    const client = new ConsumptionClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listOperations()).resolves.toEqual(OPERATIONS_PAYLOAD);
    expect(calls).toBe(2);
  });

  test("exhausted network errors rethrow the original failure", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new TypeError("dns failure");
    };
    const client = new ConsumptionClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listOperations()).rejects.toThrow("dns failure");
  });

  test("parallel requests keep independent retry state", async () => {
    const mock = mockFetch((call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "0" }) : json(OPERATIONS_PAYLOAD)
    );
    const { sleep } = recordingSleep();
    const client = new ConsumptionClient({ fetch: mock.fetch, sleep, maxRetries: 1, baseDelayMs: 1 });
    const [first, second] = await Promise.all([client.listOperations(), client.listOperations()]);
    expect(first).toEqual(OPERATIONS_PAYLOAD);
    expect(second).toEqual(OPERATIONS_PAYLOAD);
    expect(mock.calls).toHaveLength(3);
  });

  test("path traversal segments are rejected", async () => {
    const client = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getBudget(SUBSCRIPTION, "..")).rejects.toThrow("Path traversal segment rejected");
    await expect(client.getBudget(SUBSCRIPTION, ".")).rejects.toThrow("Path traversal segment rejected");
  });

  test("missing path parameters are rejected before any request", async () => {
    const mock = mockFetch(() => json({}));
    const client = new ConsumptionClient({ fetch: mock.fetch });
    await expect(client.getBudget(SUBSCRIPTION, "")).rejects.toThrow("Missing path parameter");
    expect(mock.calls).toHaveLength(0);
  });

  test("CRLF sequences in configured headers are rejected", async () => {
    const mock = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = new ConsumptionClient({
      fetch: mock.fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls).toHaveLength(0);
  });

  test("CRLF sequences in the bearer token are rejected", async () => {
    const mock = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const client = new ConsumptionClient({ fetch: mock.fetch, token: "abc\nInjected: 1", maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("cross-origin base URLs are blocked by buildUrl", () => {
    const client = new ConsumptionClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.example.test/providers")).toThrow("URL origin mismatch");
  });

  test("json bodies are serialized once and reused across retries", async () => {
    const budget: Budget = { name: BUDGET_NAME, properties: { amount: 5, category: "Cost" } };
    const mock = mockFetch((call) => (call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "0" }) : json(budget, 201)));
    const { sleep } = recordingSleep();
    const client = new ConsumptionClient({ fetch: mock.fetch, sleep, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.createOrUpdateBudget(SUBSCRIPTION, BUDGET_NAME, budget)).resolves.toEqual(budget);
    expect(mock.calls.map((call) => call.body)).toEqual([JSON.stringify(budget), JSON.stringify(budget)]);
    expect(mock.calls.every((call) => call.method === "PUT")).toBe(true);
  });
});

describe("chaos: MCP server under failure", () => {
  test("tools report exhausted 503 retries as error content", async () => {
    const mock = mockFetch(() => json({ message: "unavailable" }, 503));
    const server = createMcpServer(new ConsumptionClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("tools surface timeout failures without throwing", async () => {
    const tools = createMcpTools(new ConsumptionClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Request timed out");
  });

  test("tools share the single-flight refresh of their client", async () => {
    let refreshes = 0;
    const mock = mockFetch((_call, _url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer shared" ? json(OPERATIONS_PAYLOAD) : json({ message: "expired" }, 401);
    });
    const server = createMcpServer(
      new ConsumptionClient({
        fetch: mock.fetch,
        oauth: {
          token: "stale",
          refresh: async () => {
            refreshes += 1;
            await Promise.resolve();
            return "shared";
          },
        },
        maxRetries: 2,
        baseDelayMs: 1,
      })
    );
    const results = await Promise.all([
      server.callTool("operations_list", {}),
      server.callTool("operations_list", {}),
      server.callTool("operations_list", {}),
    ]);
    expect(refreshes).toBe(1);
    for (const result of results) {
      expect(result.isError).toBeUndefined();
    }
  });

  test("validation errors never reach fetch", async () => {
    const mock = mockFetch(() => json(OPERATIONS_PAYLOAD));
    const server = createMcpServer(new ConsumptionClient({ fetch: mock.fetch }));
    const result = await server.callTool("budgets_get", { subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });
});
