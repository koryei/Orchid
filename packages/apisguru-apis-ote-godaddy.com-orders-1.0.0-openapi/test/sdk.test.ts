import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const orderSummary = {
  orderId: "9001",
  currency: "USD",
  createdAt: "2024-05-01T10:00:00Z",
  pricing: { total: "12340000" },
  items: [{ label: "Domain Registration" }],
};

const orderDetail = {
  orderId: "9001",
  currency: "USD",
  createdAt: "2024-05-01T10:00:00Z",
  pricing: {
    total: 12340000,
    subtotal: 12000000,
    list: 13000000,
    savings: 1000000,
    discount: 0,
    taxes: 340000,
    fees: { total: 0 },
  },
  billTo: {
    contact: {
      nameFirst: "Ada",
      nameLast: "Lovelace",
      email: "ada@example.test",
      phone: "+1.4805555555",
      addressMailing: {
        address1: "1 Main St",
        city: "Tempe",
        state: "AZ",
        postalCode: "85281",
        country: "US",
      },
    },
  },
  payments: [{ paymentProfileId: "pp-1", amount: 12340000, category: "CREDIT_CARD" }],
  items: [
    {
      label: "Domain Registration",
      quantity: 1,
      pricing: {
        subtotal: 12000000,
        list: 13000000,
        savings: 1000000,
        sale: 12000000,
        discount: 0,
        taxes: 340000,
        fees: { total: 0 },
        unit: {},
      },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/orders",
      "GET /v1/orders/{orderId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOrders decodes an order list envelope", async () => {
    const payload = { orders: [orderSummary], pagination: { total: 1 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOrders();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.ote-godaddy.com/v1/orders");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOrders forwards filters, pagination and sort query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ orders: [], pagination: {} }));
    const client = createClient({ fetch });
    await client.listOrders({
      periodStart: "2024-01-01T00:00:00Z",
      periodEnd: "2024-02-01T00:00:00Z",
      domain: "example.test",
      productGroupId: 7,
      paymentProfileId: 3,
      parentOrderId: "8000",
      offset: 10,
      limit: 5,
      sort: "pricing.total",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/orders");
    expect(url.searchParams.get("periodStart")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("periodEnd")).toBe("2024-02-01T00:00:00Z");
    expect(url.searchParams.get("domain")).toBe("example.test");
    expect(url.searchParams.get("productGroupId")).toBe("7");
    expect(url.searchParams.get("paymentProfileId")).toBe("3");
    expect(url.searchParams.get("parentOrderId")).toBe("8000");
    expect(url.searchParams.get("offset")).toBe("10");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("sort")).toBe("pricing.total");
  });

  test("listOrders sends shopper and market headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ orders: [], pagination: {} }));
    const client = new OrchidClient({ fetch });
    await client.listOrders({ shopperId: "shopper-1", marketId: "en-GB" });
    expect(calls[0]?.headers.get("X-Shopper-Id")).toBe("shopper-1");
    expect(calls[0]?.headers.get("X-Market-Id")).toBe("en-GB");
  });

  test("getOrder interpolates the order id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(orderDetail));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const order = await client.getOrder("9001", { marketId: "en-US" });
    expect(order.orderId).toBe("9001");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/orders/9001");
    expect([...url.searchParams.keys()]).toEqual([]);
    expect(calls[0]?.headers.get("X-Market-Id")).toBe("en-US");
  });

  test("getOrder escapes path segments and rejects empty ids", async () => {
    const { fetch, calls } = mockFetch(() => json(orderDetail));
    const client = new OrchidClient({ fetch });
    await client.getOrder("a/b c");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/orders/a%2Fb%20c");
    await expect(client.getOrder("")).rejects.toThrow("orderId must not be empty");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ orders: [], pagination: {} }));
    const client = new OrchidClient({ fetch });
    await client.listOrders({ domain: "", sort: undefined, offset: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "RATE_LIMIT", retryAfterSec: 1 }, 429, { "Retry-After": "0" })
        : json({ orders: [], pagination: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOrders()).resolves.toEqual({ orders: [], pagination: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "INTERNAL", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOrders().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "INTERNAL", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BAD_REQUEST", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getOrder("9001")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOrders()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOrders({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/orders")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ orders: [], pagination: {} }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listOrders()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /v1/orders", "GET /v1/orders/{orderId}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_orders handler executes the SDK call with filters", async () => {
    const payload = { orders: [orderSummary], pagination: { total: 1 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_orders");
    if (!tool) {
      throw new Error("list_orders tool missing");
    }
    const result = await tool.handler({ domain: "example.test", limit: 10, sort: "-createdAt" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("domain")).toBe("example.test");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("sort")).toBe("-createdAt");
  });

  test("get_order handler validates input and forwards the order id", async () => {
    const { fetch, calls } = mockFetch(() => json(orderDetail));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_order", { orderId: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_order", { orderId: "9001", shopperId: "shopper-9" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/orders/9001");
    expect(calls[0]?.headers.get("X-Shopper-Id")).toBe("shopper-9");
  });

  test("get_order handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NOT_FOUND", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_order", { orderId: "404404" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("list_orders schema rejects out-of-range limit", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("list_orders", { limit: 20_000 });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
