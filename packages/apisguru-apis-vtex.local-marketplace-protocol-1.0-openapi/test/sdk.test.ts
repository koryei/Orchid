import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
} from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("POST /api/checkout/pub/orderForms/simulation");
    expect(keys).toContain(
      "POST /{marketplaceServicesEndpoint}/pvt/orders/{marketplaceOrderId}/invoice/{invoiceNumber}/tracking"
    );
    expect(keys).toContain(
      "PUT /{accountName}.vtexcommercestable.com.br/api/order-integration/orders/status"
    );
  });
});

describe("OrchidClient", () => {
  test("posts the fulfillment simulation payload as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ id: "1", quantity: 1 }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.fulfillmentSimulationExternalMarketplace({
      body: { items: [{ id: "1", quantity: 1 }], postalCode: "12345-000" },
      query: { sc: 1 },
    });
    expect(result).toEqual({ items: [{ id: "1", quantity: 1 }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      items: [{ id: "1", quantity: 1 }],
      postalCode: "12345-000",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/checkout/pub/orderForms/simulation");
    expect(url.searchParams.get("sc")).toBe("1");
  });

  test("expands path parameters with encoding", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.sendCategoryMappingVtexMapper({ id: "123 456", body: { categories: [] } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/portal.vtexcommercestable.com.br/api/mkp-category-mapper/categories/marketplace/123%20456");
  });

  test("sends PUT for updateOrderStatus with app credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true }));
    const client = new OrchidClient({ fetch, appKey: "key-1", appToken: "token-1" });
    const result = await client.updateOrderStatus({
      accountName: "apiexamples",
      body: { marketplaceOrderId: "7e62", marketplaceOrderStatus: "APPROVED" },
    });
    expect(result).toEqual({ success: true });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key-1");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/apiexamples.vtexcommercestable.com.br/api/order-integration/orders/status"
    );
  });

  test("replaces multiple path parameters in order placement calls", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.authorizeDispatchForFulfillmentOrder({
      accountName: "shop",
      environment: "vtexcommercestable",
      orderId: "MKP-123",
      query: { affiliateId: "MKP" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/shop.vtexcommercestable.com.br/api/fulfillment/pvt/orders/MKP-123/fulfill");
    expect(url.searchParams.get("affiliateId")).toBe("MKP");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ receipt: "abc" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.sendInvoice({
        marketplaceServicesEndpoint: "marketplaceservicesendpoint.myvtex.com",
        marketplaceOrderId: "1138342255777-01",
        body: { type: "Output", invoiceNumber: "NFe-1", items: [] },
      })
    ).resolves.toEqual({ receipt: "abc" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.orderPlacement({ fulfillmentEndpoint: "seller.example.com" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.vtexMapperRegistration({ body: {} })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.updateTrackingStatus({
      marketplaceServicesEndpoint: "svc.example.com",
      marketplaceOrderId: "1",
      invoiceNumber: "NFe-1",
      body: { isDelivered: true },
    })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.cancelOrderInMarketplace({
        marketplaceServicesEndpoint: "svc.example.com",
        marketplaceOrderId: "1",
        body: { reason: "unavailable" },
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/orders")).toThrow("Unsupported protocol");
    expect(() => expandPath("/pvt/orders/{orderId}/cancel", {})).toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.vtexMapperRegistration({})).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(20);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters are required by the tool schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "place_fulfillment_order");
    if (!tool) {
      throw new Error("place_fulfillment_order tool missing");
    }
    expect(tool.inputSchema.safeParse({ accountName: "shop" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ accountName: "shop", environment: "vtexcommercestable" }).success).toBe(
      true
    );
  });

  test("fulfillment simulation handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], logisticsInfo: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fulfillment_simulation_external_marketplace");
    if (!tool) {
      throw new Error("fulfillment simulation tool missing");
    }
    const result = await tool.handler({ body: { items: [{ id: "1", quantity: 1, seller: "1" }] } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"items":[],"logisticsInfo":[]}');
    expect(calls[0]?.method).toBe("POST");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("enqueue_new_order", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("enqueue_new_order", { accountName: "shop", body: {} });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
    expect(server.name).toBe("apisguru-apis-vtex.local-marketplace-protocol-1.0-openapi");
  });
});
