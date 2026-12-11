import { describe, expect, test } from "bun:test";
import { ConsumptionClient, ApiError, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Call {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | null | undefined;
}

type Responder = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

function mock(responder: Responder): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal,
    });
    return responder(url, init, calls.length);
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

function hanging(): Promise<Response> {
  return new Promise<Response>(() => {
    // Intentionally never settles: the SDK timeout must abort the request.
  });
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const SCOPE = `/subscriptions/${SUBSCRIPTION}`;
const BUDGET = "ChaosBudget";
const ORDER = "00000000-0000-0000-0000-000000000000";
const RESERVATION = "11111111-0000-0000-0000-000000000000";

describe("429 rate limiting", () => {
  test("honours Retry-After seconds before the retry", async () => {
    const started = Date.now();
    const m = mock((_u, _i, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const client = new ConsumptionClient({ fetch: m.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBudgets(SCOPE)).resolves.toEqual({ value: [] });
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
    expect(m.calls).toHaveLength(2);
  });

  test("falls back to linear backoff when Retry-After is invalid", async () => {
    const m = mock((_u, _i, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "not-a-number" }) : json({ value: [] })
    );
    const client = new ConsumptionClient({ fetch: m.fetch, baseDelayMs: 2, maxRetries: 1 });
    await expect(client.listBudgets(SCOPE)).resolves.toEqual({ value: [] });
    expect(m.calls).toHaveLength(2);
  });

  test("caps an oversized Retry-After at maxRetryAfterMs", async () => {
    const started = Date.now();
    const m = mock((_u, _i, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "3600" }) : json({ value: [] })
    );
    const client = new ConsumptionClient({
      fetch: m.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
      maxRetryAfterMs: 20,
    });
    await expect(client.listBudgets(SCOPE)).resolves.toEqual({ value: [] });
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("exhausts retries and rethrows the 429 ApiError with its body", async () => {
    const m = mock(() => json({ error: { code: "TooManyRequests" } }, 429));
    const client = new ConsumptionClient({ fetch: m.fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listBudgets(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ error: { code: "TooManyRequests" } });
    }
    expect(m.calls).toHaveLength(3);
  });
});

describe("transient outages", () => {
  for (const status of [502, 503, 504]) {
    test(`retries ${status} then succeeds`, async () => {
      const m = mock((_u, _i, call) =>
        call <= 2 ? json({ message: "unavailable" }, status) : json({ properties: { tags: [{ key: "team" }] } })
      );
      const client = new ConsumptionClient({ fetch: m.fetch, baseDelayMs: 1, maxRetries: 3 });
      const result = await client.getTags(SCOPE);
      expect(result.properties?.tags?.[0]?.key).toBe("team");
      expect(m.calls).toHaveLength(3);
    });
  }

  test("retries network rejections and then surfaces the original error", async () => {
    const m = mock(() => {
      throw new TypeError("network unreachable");
    });
    const client = new ConsumptionClient({ fetch: m.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).rejects.toThrow("network unreachable");
    expect(m.calls).toHaveLength(3);
  });

  test("does not retry a non-retryable 403", async () => {
    const m = mock(() => json({ message: "forbidden" }, 403));
    const client = new ConsumptionClient({ fetch: m.fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(m.calls).toHaveLength(1);
  });
});

describe("timeouts and cancellation", () => {
  test("per-attempt timeout aborts a hanging request", async () => {
    const m = mock(() => hanging());
    const client = new ConsumptionClient({ fetch: m.fetch, timeoutMs: 10, maxRetries: 0, baseDelayMs: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("Request timed out");
    expect(m.calls[0]?.signal?.aborted).toBe(true);
  });

  test("caller AbortSignal prevents dispatch when already aborted", async () => {
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch, baseDelayMs: 1, maxRetries: 0 });
    const controller = new AbortController();
    controller.abort();
    await expect(client.listBudgets(SCOPE, { signal: controller.signal })).rejects.toThrow("Request aborted");
    expect(m.calls).toHaveLength(0);
  });

  test("caller AbortSignal aborts an in-flight request", async () => {
    const m = mock(() => hanging());
    const client = new ConsumptionClient({ fetch: m.fetch, timeoutMs: 60_000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.listOperations({ signal: controller.signal }).catch((err: unknown) => err);
    await new Promise((resolve) => setTimeout(resolve, 5));
    controller.abort();
    const error = await pending;
    expect(m.calls[0]?.signal?.aborted).toBe(true);
    expect((error as Error).message).toBe("Request aborted");
  });
});

describe("malformed and empty payloads", () => {
  test("malformed JSON on a 200 raises ApiError with status 200", async () => {
    const m = mock(() => text("{not-json"));
    const client = new ConsumptionClient({ fetch: m.fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.body).toBe("{not-json");
    }
  });

  test("empty 204 body resolves to undefined", async () => {
    const m = mock(() => new Response(null, { status: 204 }));
    const client = new ConsumptionClient({ fetch: m.fetch, maxRetries: 0 });
    await expect(client.deleteBudget(SCOPE, BUDGET)).resolves.toBeUndefined();
  });

  test("empty 200 body resolves to undefined for a GET", async () => {
    const m = mock(() => new Response("", { status: 200 }));
    const client = new ConsumptionClient({ fetch: m.fetch, maxRetries: 0 });
    const result = await client.getBudget(SCOPE, BUDGET);
    expect(result).toBeUndefined();
  });

  test("truncated JSON error body is preserved as text on ApiError", async () => {
    const m = mock(() => text("{\"message\": \"tru", 500));
    const client = new ConsumptionClient({ fetch: m.fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("{\"message\": \"tru");
    }
  });

  test("a streamed response body is fully consumed", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode("{\"value\":"));
        controller.enqueue(encoder.encode("[{\"name\":\"op\"}]}"));
        controller.close();
      },
    });
    const m = mock(() => new Response(stream, { status: 200 }));
    const client = new ConsumptionClient({ fetch: m.fetch, maxRetries: 0 });
    await expect(client.listOperations()).resolves.toEqual({ value: [{ name: "op" }] });
  });
});

describe("OAuth single-flight refresh", () => {
  test("concurrent requests share a single token refresh", async () => {
    let refreshes = 0;
    let resolveToken: (token: string) => void = () => undefined;
    const provider = (): Promise<string> => {
      refreshes += 1;
      return new Promise<string>((resolve) => {
        resolveToken = resolve;
      });
    };
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch, tokenProvider: provider });
    const pending = [client.listBudgets(SCOPE), client.listOperations(), client.getTags(SCOPE)];
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(refreshes).toBe(1);
    resolveToken("token-1");
    await Promise.all(pending);
    expect(m.calls.every((call) => call.headers.get("Authorization") === "Bearer token-1")).toBe(true);
    expect(refreshes).toBe(1);
  });

  test("a cached token is reused across sequential requests", async () => {
    let refreshes = 0;
    const provider = (): string => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch, tokenProvider: provider });
    await client.listBudgets(SCOPE);
    await client.listOperations();
    expect(refreshes).toBe(1);
    expect(m.calls[1]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("a 401 forces exactly one refresh and replays the request", async () => {
    let refreshes = 0;
    const provider = (): string => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const m = mock((_u, init, call) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (call === 1 || auth === "Bearer token-1") {
        return json({ message: "expired" }, 401);
      }
      return json({ value: [] });
    });
    const client = new ConsumptionClient({ fetch: m.fetch, tokenProvider: provider, maxRetries: 0 });
    await expect(client.listBudgets(SCOPE)).resolves.toEqual({ value: [] });
    expect(refreshes).toBe(2);
    expect(m.calls).toHaveLength(2);
    expect(m.calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a rejected refresh propagates and clears the in-flight promise", async () => {
    let attempts = 0;
    const provider = (): Promise<string> => {
      attempts += 1;
      return attempts === 1 ? Promise.reject(new Error("refresh failed")) : Promise.resolve("token-ok");
    };
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch, tokenProvider: provider });
    await expect(client.listBudgets(SCOPE)).rejects.toThrow("refresh failed");
    await expect(client.listBudgets(SCOPE)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("concurrent 401 responses collapse into one refresh", async () => {
    let refreshes = 0;
    const provider = (): string => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const m = mock((_u, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer token-1" ? json({ message: "expired" }, 401) : json({ value: [] });
    });
    const client = new ConsumptionClient({ fetch: m.fetch, tokenProvider: provider, maxRetries: 0 });
    await Promise.all([client.listBudgets(SCOPE), client.listOperations(), client.getTags(SCOPE)]);
    expect(refreshes).toBe(2);
  });

  test("a static token is sent when no token provider is configured", async () => {
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch, token: "static" });
    await client.listOperations();
    expect(m.calls[0]?.headers.get("Authorization")).toBe("Bearer static");
  });
});

describe("hostile inputs", () => {
  test("CRLF in the bearer token is rejected before dispatch", async () => {
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch, token: "abc\r\nX-Injected: 1" });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(m.calls).toHaveLength(0);
  });

  test("protocol-relative paths are blocked as SSRF", () => {
    const client = new ConsumptionClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.example.com/providers")).toThrow("SSRF blocked");
  });

  test("absolute URLs are blocked as SSRF", () => {
    const client = new ConsumptionClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.example.com/providers")).toThrow("SSRF blocked");
  });

  test("non-HTTP protocols are rejected", () => {
    const client = new ConsumptionClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers")).toThrow("Unsupported protocol");
  });

  test("path traversal in reservation ids is rejected", async () => {
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch });
    await expect(
      client.listReservationDetailsByReservationOrderAndReservation(ORDER, "..", "filter")
    ).rejects.toThrow("Path traversal segment rejected");
    expect(m.calls).toHaveLength(0);
  });

  test("prototype pollution keys in query params stay own-properties", async () => {
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch });
    await client.listUsageDetails(SCOPE, { filter: "__proto__[polluted]=1" });
    const url = new URL(m.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("__proto__[polluted]=1");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("missing path parameters are rejected", async () => {
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch });
    await expect(client.getBudget(SCOPE, "")).rejects.toThrow("Missing path parameter: budgetName");
    expect(m.calls).toHaveLength(0);
  });
});

describe("MCP chaos behaviour", () => {
  test("a retried 503 eventually succeeds through the tool handler", async () => {
    const m = mock((_u, _i, call) => (call === 1 ? json({ message: "down" }, 503) : json({ value: [] })));
    const server = createMcpServer(new ConsumptionClient({ fetch: m.fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("budgets_list", { scope: SCOPE });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[]}");
  });

  test("a malformed JSON response is reported as a tool error", async () => {
    const m = mock(() => text("{broken"));
    const server = createMcpServer(new ConsumptionClient({ fetch: m.fetch, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("unknown tool names are rejected without dispatch", async () => {
    const m = mock(() => json({ value: [] }));
    const server = createMcpServer(new ConsumptionClient({ fetch: m.fetch }));
    const result = await server.callTool("budgets_unknown", {});
    expect(result.isError).toBe(true);
    expect(m.calls).toHaveLength(0);
  });

  test("strict schemas reject extra keys on every tool", () => {
    const tools = createMcpTools(new ConsumptionClient({ fetch: mock(() => json({})).fetch }));
    for (const tool of tools) {
      expect(tool.inputSchema.safeParse({ __extra: 1 }).success).toBe(false);
    }
  });

  test("budgets_delete returns null on an empty 204", async () => {
    const m = mock(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new ConsumptionClient({ fetch: m.fetch }));
    const result = await server.callTool("budgets_delete", { scope: SCOPE, budgetName: BUDGET });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("reservation summaries tool validates grain before dispatch", async () => {
    const m = mock(() => json({ value: [] }));
    const server = createMcpServer(new ConsumptionClient({ fetch: m.fetch }));
    const invalid = await server.callTool("reservations_summaries_list_by_reservation_order_and_reservation", {
      reservationOrderId: ORDER,
      reservationId: RESERVATION,
      grain: "weekly",
    });
    expect(invalid.isError).toBe(true);
    expect(m.calls).toHaveLength(0);
  });

  test("a 429 storm surfaces as a status-prefixed tool error", async () => {
    const m = mock(() => json({ message: "slow" }, 429));
    const server = createMcpServer(new ConsumptionClient({ fetch: m.fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("tags_get", { scope: SCOPE });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
    expect(m.calls).toHaveLength(2);
  });
});
