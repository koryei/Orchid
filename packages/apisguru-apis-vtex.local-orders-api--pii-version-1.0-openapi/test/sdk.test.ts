import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type InvoiceNotificationRequest,
  type ListOrdersRequest,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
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

const listRequest: ListOrdersRequest = {
  f_creationDate: "creationDate:[2021-11-01T00:00:00.000Z TO 2022-11-10T02:00:00.000Z]",
  per_page: 15,
  page: 1,
};

const invoiceRequest: InvoiceNotificationRequest = {
  type: "Output",
  issuedDate: "2010-01-31",
  invoiceNumber: "9999",
  invoiceValue: "10000",
  items: [{ itemIndex: "0", price: 10000, quantity: 1 }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /api/orders/extendsearch/orders",
      "GET /api/orders/pvt/document/{orderId}",
      "POST /api/orders/pvt/document/{orderId}/actions/start-handling",
      "POST /api/orders/pvt/document/{orderId}/cancel",
      "POST /api/orders/pvt/document/{orderId}/invoices",
      "POST /api/orders/pvt/document/{orderId}/payment/{paymentId}/notify-payment",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOrders posts the body and query filter to the extendsearch path", async () => {
    const payload = {
      list: [{ orderId: "v502559llux-01", sequence: "502559", status: "invoiced", statusDescription: "Faturado" }],
      facets: [],
      paging: { currentPage: 1, pages: 6, perPage: 15, total: 84 },
      stats: { stats: {} },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, appKey: "key", appToken: "token" });
    const result = await client.listOrders(listRequest, { f_hasInputInvoice: true });

    expect(result.paging.total).toBe(84);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://vtex.local");
    expect(url.pathname).toBe("/api/orders/extendsearch/orders");
    expect(url.searchParams.get("f_hasInputInvoice")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(listRequest);
  });

  test("getOrder encodes the order ID and forwards the reason query", async () => {
    const order = { orderId: "v5195004lux-01", sequence: "502556", status: "handling", value: 1160 };
    const { fetch, calls } = mockFetch(() => json(order));
    const client = createClient({ fetch, baseUrl: "https://account.vtexcommercestable.com.br" });
    const result = await client.getOrder("v5195004lux-01", { reason: "data-validation" });

    expect(result.value).toBe(1160);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/orders/pvt/document/v5195004lux-01");
    expect(url.searchParams.get("reason")).toBe("data-validation");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("startHandling resolves with no content on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.startHandling("123")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/orders/pvt/document/123/actions/start-handling");
  });

  test("cancelOrder sends the reason and decodes the receipt", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ date: "2014-02-07T15:22:56.7612218-02:00", orderId: "123543123", receipt: "38e0e47da2934847b489216d208cfd91" })
    );
    const client = new OrchidClient({ fetch });
    const receipt = await client.cancelOrder("123543123", { reason: "Unexpected stock shortage" });
    expect(receipt.receipt).toBe("38e0e47da2934847b489216d208cfd91");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ reason: "Unexpected stock shortage" });
  });

  test("invoiceNotification posts the invoice payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ date: "2014-02-07", orderId: "123", receipt: null }));
    const client = new OrchidClient({ fetch });
    const receipt = await client.invoiceNotification("123", invoiceRequest);
    expect(receipt.receipt).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(invoiceRequest);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/orders/pvt/document/123/invoices");
  });

  test("sendPaymentNotification targets order and payment IDs", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.sendPaymentNotification("70caf3941s6df1", "45hsfg5jkyu1384jdsfgh654sfgj1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/api/orders/pvt/document/70caf3941s6df1/payment/45hsfg5jkyu1384jdsfgh654sfgj1/notify-payment"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ orderId: "1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const order = await client.getOrder("1");
    expect(order.orderId).toBe("1");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.startHandling("1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.cancelOrder("1")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOrder("1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOrder("1", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and cross-origin base URLs", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getOrder("../admin")).rejects.toThrow("Unsafe path parameter");
    await expect(client.sendPaymentNotification("1", "a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/orders")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(client.getOrder("1")).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_order handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ orderId: "v1", value: 42 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_order");
    if (!tool) {
      throw new Error("get_order tool missing");
    }
    const result = await tool.handler({ orderId: "v1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ orderId: "v1", value: 42 }));
    expect(calls).toHaveLength(1);
  });

  test("list_orders handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "too many" }, 429, { "Retry-After": "0" }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("list_orders", { page: 1 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("list_orders", listRequest);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("every tool handler executes against a mock server", async () => {
    const { fetch } = mockFetch(() => json({ orderId: "v1", receipt: "r" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const inputs: Record<string, unknown> = {
      list_orders: listRequest,
      get_order: { orderId: "v1" },
      start_handling_order: { orderId: "v1" },
      cancel_order: { orderId: "v1" },
      order_invoice_notification: { orderId: "v1", ...invoiceRequest },
      send_payment_notification: { orderId: "v1", paymentId: "p1" },
    };
    expect(tools).toHaveLength(6);
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result.isError).toBeUndefined();
    }
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
