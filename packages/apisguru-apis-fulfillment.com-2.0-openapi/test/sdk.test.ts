import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FulfillmentClient,
  SDK_ENDPOINTS,
  createClient,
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

const sampleOrder = {
  id: 123,
  merchantOrderId: "MO-1",
  merchantShippingMethod: "Ground",
  recordedOn: "2024-01-01T00:00:00.000Z",
  currentStatus: { id: 1, status: { code: "010101", stage: {}, state: {} } },
  merchant: { id: 9, name: "Merchant" },
  originalConsignee: { id: 1, address1: "1 Main St" },
  validatedConsignee: { id: 1, address1: "1 Main St" },
};

const recipient = {
  address1: "1 Main St",
  addressLocality: "Boston",
  addressRegion: "MA",
  country: "US",
  email: "buyer@example.com",
  firstName: "Ada",
  lastName: "Lovelace",
  phone: "555-0100",
  postalCode: "02110",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /accounting",
      "GET /inventory",
      "POST /oauth/access_token",
      "GET /orders",
      "POST /orders",
      "DELETE /orders/{id}",
      "GET /orders/{id}",
      "PUT /orders/{id}/ship",
      "PUT /orders/{id}/status",
      "GET /returns",
      "PUT /returns",
      "GET /track",
      "GET /users/me",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("FulfillmentClient", () => {
  test("listOrders sends the bearer token and CSV query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [sampleOrder], meta: {} }));
    const client = new FulfillmentClient({ fetch, accessToken: "tok-1" });
    const result = await client.listOrders({
      fromDate: "2024-01-01T00:00:00Z",
      toDate: "2024-02-01T00:00:00Z",
      merchantIds: [1, 2],
      hydrate: ["lineItems"],
    });
    expect(result.data?.[0]?.id).toBe(123);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.fulfillment.com");
    expect(url.pathname).toBe("/v2/orders");
    expect(url.searchParams.get("merchantIds")).toBe("1,2");
    expect(url.searchParams.get("hydrate")).toBe("lineItems");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrder posts the payload and validates line items", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleOrder, 201));
    const client = createClient({ fetch });
    const order = await client.createOrder({
      merchantOrderId: "MO-1",
      shippingMethod: "Ground",
      recipient,
      items: [{ sku: "SKU-1", quantity: 2, declaredValue: "12.50" }],
    });
    expect(order.id).toBe(123);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").merchantOrderId).toBe("MO-1");
    await expect(
      client.createOrder({
        merchantOrderId: "MO-2",
        shippingMethod: "Ground",
        recipient,
        items: [{ sku: "SKU-1", quantity: 0, declaredValue: "1.00" }],
      })
    ).rejects.toThrow("quantity must be >= 1");
    await expect(
      client.createOrder({
        merchantOrderId: "MO-3",
        shippingMethod: "Ground",
        recipient,
        items: [{ sku: "SKU-1", quantity: 1, declaredValue: "abc" }],
      })
    ).rejects.toThrow("declaredValue must be a numeric string");
  });

  test("getOrder, cancelOrder, shipOrder and updateOrderStatus address /orders/{id}", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleOrder));
    const client = new FulfillmentClient({ fetch });
    await client.getOrder(123, { merchantId: 9, hydrate: ["integrator"] });
    await client.cancelOrder(123);
    await client.shipOrder(123, { trackingNumber: "1Z999", weightOverride: 2.5 });
    await client.updateOrderStatus(123, { reason: "shipped", status: { code: "030201" } });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v2/orders/123",
      "DELETE /v2/orders/123",
      "PUT /v2/orders/123/ship",
      "PUT /v2/orders/123/status",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("merchantId")).toBe("9");
    await expect(
      client.updateOrderStatus(1, { reason: "bad", status: { code: "12" } })
    ).rejects.toThrow("six digit");
  });

  test("listAccounting, listInventory and listReturns forward their query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [], meta: {} }));
    const client = new FulfillmentClient({ fetch });
    await client.listAccounting({
      fromDate: "2024-01-01T00:00:00Z",
      toDate: "2024-01-31T00:00:00Z",
      hydrate: ["items"],
      warehouseIds: [1, 2],
    });
    await client.listInventory({ externalSkuNames: ["sku-a", "sku-b"], limit: 10 });
    await client.listReturns({ fromDate: "2024-01-01T00:00:00Z", toDate: "2024-01-31T00:00:00Z" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v2/accounting",
      "/v2/inventory",
      "/v2/returns",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("warehouseIds")).toBe("1,2");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("externalSkuNames")).toBe("sku-a,sku-b");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("limit")).toBe("10");
    await expect(
      client.listOrders({ fromDate: "2024-02-01T00:00:00Z", toDate: "2024-01-01T00:00:00Z" })
    ).rejects.toThrow("fromDate must be before or at toDate");
  });

  test("createReturn validates the RMA payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ rmaNumber: "RMA-1" }, 201));
    const client = new FulfillmentClient({ fetch });
    const rma = await client.createReturn({
      items: [{ sku: "SKU-1", quantityExpected: 1 }],
      recipient,
      rmaNumber: "RMA-1",
    });
    expect(rma.rmaNumber).toBe("RMA-1");
    expect(calls[0]?.method).toBe("PUT");
    await expect(
      client.createReturn({ items: [], recipient, rmaNumber: "RMA-1" })
    ).rejects.toThrow("at least one RMA item");
    await expect(
      client.createReturn({
        items: [{ sku: "SKU-1", quantityExpected: 1 }],
        recipient,
        rmaNumber: " ",
      })
    ).rejects.toThrow("rmaNumber is required");
  });

  test("trackPackage and getCurrentUser hit /track and /users/me", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/track")
        ? json({ trackingNumber: { value: "1Z999" }, trackedEvents: [] })
        : json({ id: 7, username: "api-user" })
    );
    const client = new FulfillmentClient({ fetch });
    const tracked = await client.trackPackage("1Z999");
    expect(tracked.trackingNumber?.value).toBe("1Z999");
    const me = await client.getCurrentUser();
    expect(me.username).toBe("api-user");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("trackingNumber")).toBe("1Z999");
    await expect(client.trackPackage("  ")).rejects.toThrow("trackingNumber is required");
  });

  test("createAccessToken stores the token and validates credentials", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ access_token: "fresh", refresh_token: "r-1", expires_in: 604800, token_type: "Bearer" })
    );
    const client = new FulfillmentClient({ fetch });
    const token = await client.createAccessToken({
      grant_type: "password",
      client_id: "cid",
      client_secret: "secret",
      username: "user",
      password: "pass",
    });
    expect(token.access_token).toBe("fresh");
    expect(JSON.parse(calls[0]?.body ?? "{}").scope).toBe("oms");
    const after = mockFetch(() => json({}));
    const reuse = new FulfillmentClient({ fetch: after.fetch });
    await reuse.createAccessToken({
      grant_type: "refresh_token",
      client_id: "cid",
      client_secret: "secret",
      refresh_token: "r-1",
    });
    expect(JSON.parse(after.calls[0]?.body ?? "{}").refresh_token).toBe("r-1");
    await expect(
      client.createAccessToken({
        grant_type: "password",
        client_id: " ",
        client_secret: "secret",
        username: "user",
        password: "pass",
      })
    ).rejects.toThrow("client_id and client_secret are required");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new FulfillmentClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getOrder("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.cancelOrder("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/orders/{id}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(
      () => new FulfillmentClient({ baseUrl: "ftp://example.test" }).buildUrl("/orders")
    ).toThrow("Unsupported protocol");
    const client = new FulfillmentClient({ baseUrl: "https://example.test/v2/" });
    expect(client.buildUrl("/orders").toString()).toBe("https://example.test/v2/orders");
    expect(client.buildUrl("/orders", {}, { page: 1, empty: "" }).toString()).toBe(
      "https://example.test/v2/orders?page=1"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new FulfillmentClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listInventory()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new FulfillmentClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCurrentUser().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new FulfillmentClient({ fetch, maxRetries: 3 });
    await expect(client.getOrder(9)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new FulfillmentClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getCurrentUser({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection and supports token rotation", async () => {
    const client = new FulfillmentClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getCurrentUser()).rejects.toThrow("Invalid CRLF sequence in header value");
    const { fetch, calls } = mockFetch(() => json({}));
    const rotating = new FulfillmentClient({ fetch, accessToken: "old" });
    rotating.setAccessToken("new");
    await rotating.getCurrentUser();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer new");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_order handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleOrder));
    const tools = createMcpTools(new FulfillmentClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_order");
    if (!tool) {
      throw new Error("get_order tool missing");
    }
    const result = await tool.handler({ id: 123, hydrate: ["lineItems"] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").id).toBe(123);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("hydrate")).toBe("lineItems");
  });

  test("create_order validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new FulfillmentClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_order", { merchantOrderId: "MO-1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_order", {
      merchantOrderId: "MO-1",
      shippingMethod: "Ground",
      recipient,
      items: [{ sku: "SKU-1", quantity: 1, declaredValue: "1.00" }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("generate_access_token and list_accounting handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/oauth/access_token")
        ? json({ access_token: "tok" })
        : json({ data: [], meta: { pagination: { count: 0 } } })
    );
    const server = createMcpServer(new FulfillmentClient({ fetch }));
    const token = await server.callTool("generate_access_token", {
      grant_type: "password",
      client_id: "cid",
      client_secret: "secret",
      username: "user",
      password: "pass",
    });
    expect(token.isError).toBeUndefined();
    expect(JSON.parse(token.content[0]?.text ?? "{}").access_token).toBe("tok");
    const accounting = await server.callTool("list_accounting", {
      fromDate: "2024-01-01T00:00:00Z",
      toDate: "2024-01-31T00:00:00Z",
      hydrate: ["items"],
    });
    expect(accounting.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET"]);
    const badGrant = await server.callTool("generate_access_token", { grant_type: "implicit" });
    expect(badGrant.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new FulfillmentClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-fulfillment.com-2.0-openapi");
    expect(server.version).toBe("2.0");
  });
});
