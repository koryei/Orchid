import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VtexCheckoutClient,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const mockCheckoutResponse = JSON.stringify({
  orderFormId: "ede846222cd44046ba6c638442c3505a",
  items: [{ id: "2", quantity: 1, seller: "1" }],
  value: 15000,
});

describe("SDK endpoint manifest", () => {
  test("declares 32 unique operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(32);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(32);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("exposes the documented checkout operations", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /api/checkout/pub/orderForm");
    expect(keys).toContain("POST /api/checkout/pub/orderForm/{orderFormId}/items");
    expect(keys).toContain("PUT /api/checkout/pub/orders");
    expect(keys).toContain("GET /checkout/changeToAnonymousUser/{orderFormId}");
  });
});

describe("VtexCheckoutClient", () => {
  test("gets the current cart with query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: mockCheckoutResponse }]);
    const client = createClient({ baseUrl: "https://sandbox.vtex.test", fetch });
    const cart = await client.createANewCart({ forceNewCart: true });
    expect(cart.orderFormId).toBe("ede846222cd44046ba6c638442c3505a");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/api/checkout/pub/orderForm");
    expect(url.searchParams.get("forceNewCart")).toBe("true");
  });

  test("adds cart items with a JSON body and repeated query values", async () => {
    const { fetch, calls } = mockFetch([{ body: mockCheckoutResponse }]);
    const client = new VtexCheckoutClient({ baseUrl: "https://sandbox.vtex.test", fetch });
    await client.items(
      "cart-1",
      { orderItems: [{ id: "2005", quantity: 3, seller: "1", index: 0 }] },
      { allowedOutdatedData: ["paymentData", "shippingData"] }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      orderItems: [{ id: "2005", quantity: 3, seller: "1", index: 0 }],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/checkout/pub/orderForm/cart-1/items");
    expect(url.searchParams.getAll("allowedOutdatedData")).toEqual(["paymentData", "shippingData"]);
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: mockCheckoutResponse }]);
    const client = createClient({ baseUrl: "https://sandbox.vtex.test", fetch });
    await client.getCartInformationById("a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/checkout/pub/orderForm/a%20b");
    expect(() =>
      buildUrl("https://sandbox.vtex.test", "/api/checkout/pub/orderForm/{orderFormId}", { orderFormId: "../admin" })
    ).toThrow();
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([{ status: 503, body: "unavailable" }, { body: mockCheckoutResponse }]);
    const client = createClient({ baseUrl: "https://sandbox.vtex.test", fetch, baseDelayMs: 1 });
    const cart = await client.getCartInformationById("cart-1");
    expect(cart.value).toBe(15000);
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on 429 responses", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "too many requests" },
      { body: mockCheckoutResponse },
    ]);
    const client = createClient({ baseUrl: "https://sandbox.vtex.test", fetch, baseDelayMs: 1 });
    await client.getCartInformationById("cart-1");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ message: "not found" }) }]);
    const client = createClient({ baseUrl: "https://sandbox.vtex.test", fetch, baseDelayMs: 1 });
    const failure = client.getCartInformationById("missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends the VTEX app key and token headers", async () => {
    const { fetch, calls } = mockFetch([{ body: mockCheckoutResponse }]);
    const client = createClient({
      baseUrl: "https://sandbox.vtex.test",
      fetch,
      appKey: "vtexappkey-store",
      appToken: "secret-token",
    });
    await client.getCartInformationById("cart-1");
    expect(calls[0]?.headers.get("x-vtex-api-appkey")).toBe("vtexappkey-store");
    expect(calls[0]?.headers.get("x-vtex-api-apptoken")).toBe("secret-token");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ appToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("sets custom field values on the orderForm", async () => {
    const { fetch, calls } = mockFetch([{ body: mockCheckoutResponse }, { body: mockCheckoutResponse }]);
    const client = createClient({ baseUrl: "https://sandbox.vtex.test", fetch });
    await client.setMultipleCustomFieldValues("cart-1", "app-1", { fieldA: "valueA" });
    await client.setSingleCustomFieldValue("cart-1", "app-1", "fieldA", { value: "valueB" });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/checkout/pub/orderForm/cart-1/customData/app-1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/checkout/pub/orderForm/cart-1/customData/app-1/fieldA");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ value: "valueB" });
  });

  test("places an order with the sales channel query parameter", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ orders: [{ orderId: "1-01" }] }) }]);
    const client = createClient({ baseUrl: "https://sandbox.vtex.test", fetch });
    const result = await client.placeOrder(
      {
        clientProfileData: { email: "a@b.c" },
        items: [{ id: "1", quantity: 1, seller: "1" }],
        paymentData: { payments: [] },
        shippingData: { selectedAddresses: [] },
      },
      { sc: 1 }
    );
    expect(result.orders?.length).toBe(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("sc")).toBe("1");
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      baseUrl: "https://sandbox.vtex.test",
      fetch: hanging,
      timeoutMs: 5,
      maxRetries: 0,
    });
    await expect(client.getWindowToChangeSeller()).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: mockCheckoutResponse }]);
    const context = createToolContext({ baseUrl: "https://sandbox.vtex.test", fetch });
    const result = await callTool("vtex_getCartInformationById", { orderFormId: "cart-1" }, context);
    expect(result).toEqual(JSON.parse(mockCheckoutResponse));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/checkout/pub/orderForm/cart-1");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl: "https://sandbox.vtex.test",
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("vtex_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("vtex_getCartInformationById", { orderFormId: "" }, context)).rejects.toThrow();
    await expect(callTool("vtex_getWindowToChangeSeller", { extra: 1 }, context)).rejects.toThrow();
  });

  test("removes all items through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ items: [] }) }]);
    const context = createToolContext({ baseUrl: "https://sandbox.vtex.test", fetch });
    await callTool("vtex_removeAllItems", { orderFormId: "cart-1" }, context);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/checkout/pub/orderForm/cart-1/items/removeAll");
    expect(calls[0]?.body).toBe("{}");
  });

  test("adds a shipping address through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ body: mockCheckoutResponse }]);
    const context = createToolContext({ baseUrl: "https://sandbox.vtex.test", fetch });
    await callTool(
      "vtex_addShippingAddress",
      {
        orderFormId: "cart-1",
        selectedAddresses: [{ postalCode: "12345-000", country: "BRA", city: "Rio de Janeiro" }],
        logisticsInfo: [{ itemIndex: 0, selectedSla: "normal", selectedDeliveryChannel: "delivery" }],
      },
      context
    );
    expect(calls[0]?.method).toBe("POST");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.selectedAddresses[0].postalCode).toBe("12345-000");
    expect(body.logisticsInfo[0].selectedSla).toBe("normal");
  });
});
