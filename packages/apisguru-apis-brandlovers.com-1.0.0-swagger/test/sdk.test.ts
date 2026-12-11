import { describe, expect, test } from "bun:test";
import { ApiError, BrandLoversClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const sampleOrder = {
  orderId: "ORD-1",
  orderMarketplaceId: "MP-1",
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-02T00:00:00Z",
  status: "APPROVED",
  totalAmount: 12345,
  totalItemsAmount: 12000,
  totalShippingAmount: 345,
  totalDiscountAmount: 0,
  freight: {
    defaultAmount: 345,
    chargedAmount: 345,
    transitTime: 86400,
    crossDockingTime: 0,
    additionalInfo: "Sedex",
  },
  customer: {
    id: "C-1",
    name: "Ada Lovelace",
    documentNumber: "12345678900",
    type: "Consumer",
    phones: [{ number: "11999999999", type: "mobile" }],
  },
  billingAddress: {
    address: "Rua A",
    number: "10",
    complement: "apto 1",
    neighbourhood: "Centro",
    city: "Sao Paulo",
    state: "SP",
    countryId: "BR",
    zipCode: "01001000",
  },
  items: [],
  shippingAddress: {
    address: "Rua A",
    number: "10",
    complement: "apto 1",
    neighbourhood: "Centro",
    city: "Sao Paulo",
    state: "SP",
    countryId: "BR",
    zipCode: "01001000",
  },
  shipments: [],
};

const trackingRefundBody = {
  items: [{ skuSellerId: "SKU-1", quantity: 1 }],
  info: "customer refused delivery",
};

const shipmentStatusBody = {
  items: ["ITEM-1"],
  occurredAt: "2024-01-03T00:00:00Z",
  sellerShipmentId: "SS-1",
  courier: { name: "Correios" },
  invoice: { number: "123", serie: "1", accessKey: "0".repeat(44) },
};

describe("SDK endpoint manifest", () => {
  test("covers all 36 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(36);
    expect(keys).toContain("GET /order/{orderId}");
    expect(keys).toContain("POST /orders/shipments/shipped");
    expect(keys).toContain("PUT /products/stocks");
    expect(keys).toContain("GET /tickets");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("every operation is reachable through the route table", () => {
    const client = new BrandLoversClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const operation = client.op(endpoint.operationId);
      expect(operation.method).toBe(endpoint.method);
      expect(operation.path).toBe(endpoint.path);
      expect(operation.pathParams.join(",")).toBe(
        endpoint.path
          .split("{")
          .slice(1)
          .map((chunk) => chunk.slice(0, chunk.indexOf("}")))
          .join(",")
      );
    }
    expect(client.op("listOrders").pathParams).toEqual([]);
    expect(client.op("getOrder").pathParams).toEqual(["orderId"]);
    expect(() => client.op("nope" as "listOrders")).toThrow("Unknown operation");
  });
});

describe("BrandLoversClient", () => {
  test("getOrder interpolates the path parameter and sends the authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleOrder));
    const client = new BrandLoversClient({ fetch, authorization: "token-1" });
    const order = await client.op("getOrder").call({ orderId: "ORD-1" });
    expect(order.orderId).toBe("ORD-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.brandlovers.com/marketplace/v1/order/ORD-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("authorization")).toBe("token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOrders forwards offset and limit as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ orders: [sampleOrder], metadata: [] }));
    const client = createClient({ fetch });
    const page = await client.op("listOrders").call({ offset: 10, limit: 25 });
    expect(page.orders).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/marketplace/v1/orders");
    expect(url.searchParams.get("offset")).toBe("10");
    expect(url.searchParams.get("limit")).toBe("25");
  });

  test("POST endpoints serialize the JSON body with a content type header", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new BrandLoversClient({ fetch });
    await client.op("markShipmentSent").call({ orderId: "ORD-1" }, shipmentStatusBody);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.brandlovers.com/marketplace/v1/order/ORD-1/shipment/sent");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(shipmentStatusBody);
  });

  test("PUT bulk product prices sends the array payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new BrandLoversClient({ fetch });
    await client.op("bulkUpdateProductPrices").call([{ skuSellerId: "SKU-1", price: { default: 1000, offer: 900 } }]);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://api.brandlovers.com/marketplace/v1/products/prices");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toHaveLength(1);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ tickets: [], metadata: [] })
    );
    const client = new BrandLoversClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.op("listTickets").call()).resolves.toEqual({ tickets: [], metadata: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new BrandLoversClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.op("getProduct").call({ skuSellerId: "SKU-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new BrandLoversClient({ fetch, maxRetries: 3 });
    await expect(client.op("listOrders").call()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new BrandLoversClient({ fetch, maxRetries: 0 });
    await expect(client.op("listProducts").call()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsafe base URLs", () => {
    const client = new BrandLoversClient();
    expect(() => client.buildUrl("/order/{orderId}")).toThrow("Missing path parameter");
    expect(() => new BrandLoversClient({ baseUrl: "ftp://example.test" }).buildUrl("/orders")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new BrandLoversClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.op("listOrders").call({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(36);
    expect(new Set(keys).size).toBe(36);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("generates required path parameter fields from the route template", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "listTicketMessages");
    if (!tool) {
      throw new Error("list_ticket_messages tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ticketId: "T-1", limit: 5 }).success).toBe(true);
  });

  test("get_order handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleOrder));
    const tools = createMcpTools(new BrandLoversClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_order");
    if (!tool) {
      throw new Error("get_order tool missing");
    }
    const result = await tool.handler({ orderId: "ORD-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({ orderId: "ORD-1" });
  });

  test("cancel_shipment validates its input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new BrandLoversClient({ fetch }));
    const invalid = await server.callTool("cancel_shipment", { orderId: "ORD-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cancel_shipment", { orderId: "ORD-1", body: trackingRefundBody });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_tickets forwards the status filter and pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ tickets: [], metadata: [] }));
    const server = createMcpServer(new BrandLoversClient({ fetch, authorization: "token-2" }));
    const result = await server.callTool("list_tickets", { status: "OPEN", limit: 5 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("status")).toBe("OPEN");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(calls[0]?.headers.get("authorization")).toBe("token-2");
  });

  test("list_tickets rejects an unknown status enum value", async () => {
    const server = createMcpServer(new BrandLoversClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("list_tickets", { status: "ARCHIVED" });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new BrandLoversClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(36);
  });
});
