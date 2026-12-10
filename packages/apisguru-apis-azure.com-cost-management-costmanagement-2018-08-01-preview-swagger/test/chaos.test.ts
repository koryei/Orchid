import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { TimeoutError, parseRetryAfter, type FetchLike, type TokenProvider } from "../src/http";
import { createMcpServer } from "../src/mcp";

interface Call {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

interface Harness {
  fetch: FetchLike;
  calls: Call[];
}

function harness(handler: (call: Call, index: number) => Response | Promise<Response>): Harness {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: Call = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(call);
    return handler(call, calls.length);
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

function call(calls: Call[], index: number): Call {
  const entry = calls[index];
  if (!entry) {
    throw new Error(`missing recorded call at index ${index}`);
  }
  return entry;
}

const SUB = "55312978-ba1b-415c-9304-c6b9c43c0481";
const RG = "my-rg";

describe("retry policy", () => {
  test("retries 429 and honours a numeric Retry-After", async () => {
    const { fetch, calls } = harness((_c, index) =>
      index === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0.04" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = performance.now();
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    const elapsed = performance.now() - started;
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(30);
  });

  test("honours an HTTP-date Retry-After that is already in the past", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = harness((_c, index) =>
      index === 1 ? json({ error: {} }, 429, { "Retry-After": past }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 5_000, maxRetries: 1 });
    const started = performance.now();
    await client.operationsList();
    const elapsed = performance.now() - started;
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("retries 502 then 503 and finally succeeds", async () => {
    const { fetch, calls } = harness((_c, index) => {
      if (index === 1) return json({ error: { code: "BadGateway" } }, 502);
      if (index === 2) return json({ error: { code: "Unavailable" } }, 503);
      return json({ value: [{ name: "Microsoft.CostManagement/query/read" }] });
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.CostManagement/query/read");
    expect(calls).toHaveLength(3);
  });

  test("retries 504 gateway timeouts", async () => {
    const { fetch, calls } = harness((_c, index) =>
      index === 1 ? json({ error: { code: "Timeout" } }, 504) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("gives up after maxRetries and reports the last status", async () => {
    const { fetch, calls } = harness(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(3);
  });

  test("does not retry non-retryable 4xx statuses", async () => {
    const { fetch, calls } = harness(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("re-sends the JSON body on every attempt", async () => {
    const { fetch, calls } = harness((_c, index) =>
      index === 1 ? json({ error: {} }, 502) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.querySubscription({ subscriptionId: SUB }, { type: "Usage", timeframe: "MonthToDate" });
    expect(calls).toHaveLength(2);
    expect(call(calls, 0).body).toBe('{"type":"Usage","timeframe":"MonthToDate"}');
    expect(call(calls, 1).body).toBe(call(calls, 0).body);
    expect(call(calls, 0).method).toBe("POST");
  });

  test("retries transient network failures", async () => {
    let failures = 0;
    const fetchImpl: FetchLike = async () => {
      if (failures < 2) {
        failures += 1;
        throw new TypeError("fetch failed");
      }
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(failures).toBe(2);
  });

  test("surfaces the network error once retries are exhausted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new TypeError("connection reset");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.operationsList()).rejects.toThrow("connection reset");
  });

  test("parses Retry-After in seconds, HTTP-date form and rejects garbage", () => {
    expect(parseRetryAfter("120")).toBe(120_000);
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("   ")).toBeUndefined();
    expect(parseRetryAfter("soon")).toBeUndefined();
    const now = Date.parse("Wed, 21 Oct 2015 07:28:00 GMT");
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:30 GMT", now)).toBe(30_000);
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:27:00 GMT", now)).toBe(0);
  });
});

describe("timeouts and aborts", () => {
  test("times out a hung request with TimeoutError", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(5);
    }
  });

  test("retries a timed-out attempt before giving up", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, timeoutMs: 5, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).rejects.toThrow("Request timed out after 5ms");
    expect(attempts).toBe(3);
  });

  test("does not retry a caller abort", async () => {
    const controller = new AbortController();
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by caller")));
        controller.abort();
      });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted by caller");
    expect(attempts).toBe(1);
  });

  test("aborts while waiting to retry", async () => {
    const controller = new AbortController();
    const { fetch, calls } = harness(() => {
      controller.abort();
      return json({ error: {} }, 503);
    });
    const client = new OrchidClient({ fetch, baseDelayMs: 50, maxRetries: 3 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(1);
  });

  test("never calls fetch when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch, calls } = harness(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(calls).toHaveLength(0);
  });
});

describe("response parsing", () => {
  test("resolves 204 No Content to undefined", async () => {
    const { fetch } = harness(() => empty(204));
    const client = new OrchidClient({ fetch });
    await expect(
      client.reportsExecute({ subscriptionId: SUB, reportName: "TestReport" })
    ).resolves.toBeUndefined();
  });

  test("resolves an empty 202 body to undefined", async () => {
    const { fetch } = harness(() => empty(202));
    const client = new OrchidClient({ fetch });
    await expect(
      client.reportsExecuteByResourceGroupName({
        subscriptionId: SUB,
        resourceGroupName: RG,
        reportName: "TestReport",
      })
    ).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = harness(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("preserves a malformed error body as text", async () => {
    const { fetch } = harness(() => new Response("<html>gateway</html>", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>gateway</html>");
    }
  });

  test("parses hostile __proto__ payloads without polluting Object.prototype", async () => {
    const { fetch } = harness(() =>
      new Response('{"__proto__":{"polluted":true},"value":[]}', { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value).toEqual([]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });
});

describe("OAuth refresh races", () => {
  test("refreshes once after a 401 and retries with the new token", async () => {
    const seen: boolean[] = [];
    const provider: TokenProvider = async ({ forceRefresh }) => {
      seen.push(forceRefresh);
      return seen.length === 1 ? "token-1" : "token-2";
    };
    const { fetch, calls } = harness((entry) =>
      entry.headers.get("Authorization") === "Bearer token-2"
        ? json({ value: [] })
        : json({ error: { code: "ExpiredAuthenticationToken" } }, 401)
    );
    const client = new OrchidClient({ fetch, tokenProvider: provider, maxRetries: 0 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(seen).toEqual([false, true]);
    expect(calls).toHaveLength(2);
    expect(call(calls, 0).headers.get("Authorization")).toBe("Bearer token-1");
    expect(call(calls, 1).headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("shares one in-flight refresh between concurrent 401s", async () => {
    let issued = 0;
    const provider: TokenProvider = async () => {
      issued += 1;
      const value = `token-${issued}`;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return value;
    };
    const { fetch } = harness((entry) =>
      entry.headers.get("Authorization") === "Bearer token-2"
        ? json({ value: [] })
        : json({ error: { code: "ExpiredAuthenticationToken" } }, 401)
    );
    const client = new OrchidClient({ fetch, tokenProvider: provider, baseDelayMs: 1 });
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => client.operationsList()));
    expect(results).toHaveLength(5);
    expect(issued).toBe(2);
  });

  test("surfaces a second 401 after the refresh", async () => {
    let issued = 0;
    const provider: TokenProvider = async () => {
      issued += 1;
      return `token-${issued}`;
    };
    const { fetch, calls } = harness(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, tokenProvider: provider, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
    }
    expect(issued).toBe(2);
    expect(calls).toHaveLength(2);
  });

  test("uses a static access token when no provider is configured", async () => {
    const { fetch, calls } = harness(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "static-token" });
    await client.operationsList();
    expect(call(calls, 0).headers.get("Authorization")).toBe("Bearer static-token");
  });

  test("omits the Authorization header when no credentials exist", async () => {
    const { fetch, calls } = harness(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.operationsList();
    expect(call(calls, 0).headers.has("Authorization")).toBe(false);
  });
});

describe("hostile input", () => {
  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = harness(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nX-Evil: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects CRLF injection in the bearer token", async () => {
    const { fetch } = harness(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token\nX-Evil: 1" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects path traversal and empty path segments", async () => {
    const { fetch, calls } = harness(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() =>
      client.connectorGet({ subscriptionId: SUB, resourceGroupName: RG, connectorName: "..\\evil" })
    ).toThrow("must not contain a slash");
    expect(() =>
      client.connectorGet({ subscriptionId: SUB, resourceGroupName: RG, connectorName: "" })
    ).toThrow("must not be empty");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP resilience", () => {
  test("maps an exhausted retry into an error result carrying the status", async () => {
    const { fetch } = harness(() => json({ error: { code: "Unavailable" } }, 503));
    const server = createMcpServer(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("maps a 204 response to an OK text block", async () => {
    const { fetch } = harness(() => empty(204));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("reports_delete", { subscriptionId: SUB, reportName: "r1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("rejects unknown fields through the strict Zod schema", async () => {
    const { fetch, calls } = harness(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("alerts_list", { subscriptionId: SUB, unexpected: true });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("Invalid input")).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("reports unknown tool names as errors", async () => {
    const { fetch } = harness(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("no_such_tool", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: no_such_tool");
  });
});
