import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const ALL_ENDPOINTS = [
  "GET /v3/orders",
  "GET /v3/orders/released",
  "GET /v3/orders/released{nextCursor}",
  "GET /v3/orders/{purchaseOrderId}",
  "POST /v3/orders/{purchaseOrderId}/acknowledge",
  "POST /v3/orders/{purchaseOrderId}/cancel",
  "POST /v3/orders/{purchaseOrderId}/refund",
  "POST /v3/orders/{purchaseOrderId}/shipping",
  "GET /v3/orders{nextCursor}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(ALL_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAllOrders forwards query filters and Walmart headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ list: { elements: { order: [] } } }));
    const client = new OrchidClient({ fetch, consumerId: "consumer-1", authSignature: "sig-1" });
    const result = await client.getAllOrders({ status: "Created", limit: 5, sku: "ABC" });
    expect(result).toEqual({ list: { elements: { order: [] } } });
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/orderProxy/order-api-doc-app/rest/v3/orders");
    expect(url.searchParams.get("status")).toBe("Created");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("sku")).toBe("ABC");
    expect(call?.headers.get("WM_CONSUMER.ID")).toBe("consumer-1");
    expect(call?.headers.get("WM_SEC.AUTH_SIGNATURE")).toBe("sig-1");
    expect(call?.headers.get("WM_SVC.NAME")).toBe("Walmart Marketplace");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("getReleasedOrders requires createdStartDate and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.getReleasedOrders({ createdStartDate: "2024-01-01" });
    await client.getNextCursorReleasedOrders("abc/def");
    const released = new URL(calls[0]?.url ?? "");
    expect(released.pathname.endsWith("/v3/orders/released")).toBe(true);
    expect(released.searchParams.get("createdStartDate")).toBe("2024-01-01");
    const cursor = new URL(calls[1]?.url ?? "");
    expect(cursor.pathname.endsWith("/v3/orders/releasedabc%2Fdef")).toBe(true);
  });

  test("posts order actions with the request body and path id", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "acknowledged" }));
    const client = createClient({ fetch });
    await client.acknowledgeOrders("PO-1");
    await client.cancelOrder("PO-2", { body: "<orderCancel/>" });
    await client.refundOrder("PO-3");
    await client.shippingOrder("PO-4");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /orderProxy/order-api-doc-app/rest/v3/orders/PO-1/acknowledge",
      "POST /orderProxy/order-api-doc-app/rest/v3/orders/PO-2/cancel",
      "POST /orderProxy/order-api-doc-app/rest/v3/orders/PO-3/refund",
      "POST /orderProxy/order-api-doc-app/rest/v3/orders/PO-4/shipping",
    ]);
    expect(calls[1]?.body).toBe("<orderCancel/>");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("getOrderByPurchaseOrderId and getAllOrdersNext hit their routes", async () => {
    const { fetch, calls } = mockFetch(() => json({ order: { purchaseOrderId: "PO-9" } }));
    const client = new OrchidClient({ fetch });
    await client.getOrderByPurchaseOrderId("PO-9", { shipNode: "N1" });
    await client.getAllOrdersNext("cursor-1");
    const order = new URL(calls[0]?.url ?? "");
    expect(order.pathname.endsWith("/v3/orders/PO-9")).toBe(true);
    expect(order.searchParams.get("shipNode")).toBe("N1");
    const next = new URL(calls[1]?.url ?? "");
    expect(next.pathname.endsWith("/v3/orderscursor-1")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAllOrders()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getReleasedOrders({ createdStartDate: "2024-01-01" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad signature" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAllOrders()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text for non-JSON success payloads", async () => {
    const { fetch } = mockFetch(() => new Response("<xml>ok</xml>", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAllOrders()).resolves.toBe("<xml>ok</xml>");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAllOrders({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v3/orders")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getAllOrders()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(ALL_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_all_orders handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ list: { elements: { order: [] } } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_all_orders");
    if (!tool) {
      throw new Error("get_all_orders tool missing");
    }
    const result = await tool.handler({ limit: 2, status: "Created" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"list\":{\"elements\":{\"order\":[]}}}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("2");
  });

  test("order action tools post to the right routes", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const name of ["acknowledge_orders", "cancel_order", "refund_order", "shipping_order"]) {
      const result = await server.callTool(name, { purchaseOrderId: "PO-7" });
      expect(result.isError).toBeUndefined();
    }
    expect(calls.map((c) => new URL(c.url).pathname.split("/").slice(-1)[0])).toEqual([
      "acknowledge",
      "cancel",
      "refund",
      "shipping",
    ]);
    expect(calls.every((c) => new URL(c.url).pathname.includes("/v3/orders/PO-7/"))).toBe(true);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad signature" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_released_orders", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_released_orders", { createdStartDate: "2024-01-01" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("cursor tools and unknown tools behave correctly", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const released = await server.callTool("get_next_cursor_released_orders", { nextCursor: "c1" });
    expect(released.isError).toBeUndefined();
    const all = await server.callTool("get_all_orders_next", { nextCursor: "c2" });
    expect(all.isError).toBeUndefined();
    expect(calls).toHaveLength(2);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
