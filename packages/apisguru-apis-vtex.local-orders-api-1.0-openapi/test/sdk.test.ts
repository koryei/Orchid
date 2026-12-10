import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VtexOrdersClient,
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

const BASE = "https://orders.vtex.test";

describe("SDK endpoint manifest", () => {
  test("declares every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(28);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(28);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(keys.has("POST /api/oms/pvt/orders/{orderId}/invoice")).toBe(true);
    expect(keys.has("PUT /api/oms/pvt/orders/{orderId}/invoice/{invoiceNumber}/tracking")).toBe(true);
  });
});

describe("VtexOrdersClient", () => {
  test("gets the window to change seller as a plain number", async () => {
    const { fetch, calls } = mockFetch([{ body: "2" }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const days = await client.getWindowToChangeSeller();
    expect(days).toBe(2);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/checkout/pvt/configuration/window-to-change-seller");
  });

  test("updates the window to change seller with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: "" }]);
    const client = new VtexOrdersClient({ baseUrl: BASE, fetch });
    await client.updateWindowToChangeSeller({ waitingTime: 4 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ waitingTime: 4 });
  });

  test("lists orders forwarding every query parameter", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ list: [], paging: { currentPage: 1, pages: 0, perPage: 15, total: 0 }, facets: [] }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const result = await client.listOrders({
      f_creationDate: "creationDate:[2016-01-01T02:00:00.000Z TO 2021-01-01T01:59:59.999Z]",
      page: 2,
      per_page: 50,
      f_status: "ready-for-handling",
      incompleteOrders: false,
    });
    expect(result.paging.perPage).toBe(15);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/oms/pvt/orders");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("50");
    expect(url.searchParams.get("f_status")).toBe("ready-for-handling");
    expect(url.searchParams.get("incompleteOrders")).toBe("false");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ orderId: "v1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.getOrder("v502556llux 01");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/oms/pvt/orders/v502556llux%2001");
    expect(() => buildUrl(BASE, "/api/oms/pvt/orders/{orderId}", { orderId: "../admin" })).toThrow();
  });

  test("cancels an order and returns the receipt", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ date: "2014-02-07T15:22:56", orderId: "123543123", receipt: "abc" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const receipt = await client.cancelOrder("123543123", { reason: "Unexpected stock shortage" });
    expect(receipt.receipt).toBe("abc");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}").reason).toBe("Unexpected stock shortage");
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "too many", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ status: "Finished", isActive: true, transactionId: "t1", merchantName: "m", payments: [] }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const transaction = await client.getPaymentTransaction("v1-01");
    expect(transaction.transactionId).toBe("t1");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: { message: "not found" } }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.startHandling("missing-01");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends VTEX app key and token headers", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([]) }]);
    const client = createClient({ baseUrl: BASE, fetch, appKey: "vtexappkey-app", appToken: "secret-token" });
    await client.statusCompleted();
    expect(calls[0]?.headers.get("x-vtex-api-appkey")).toBe("vtexappkey-app");
    expect(calls[0]?.headers.get("x-vtex-api-apptoken")).toBe("secret-token");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ appToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("sends the invoice notification body for an order", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ date: "2019-01-31T18:25:43", orderId: "v1-01", receipt: null }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const receipt = await client.invoiceNotification("v1-01", {
      type: "Output",
      issuanceDate: "2019-01-31T18:25:43-05:00",
      invoiceNumber: "9999",
      invoiceValue: "10000",
      items: [{ id: "1234", price: 10000, quantity: 1 }],
    });
    expect(receipt.receipt).toBeNull();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/oms/pvt/orders/v1-01/invoice");
  });

  test("patches the partial invoice with a tracking number", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ date: "2019-02-08T13:16:13", orderId: "00-v1-01", receipt: "527b1ae2" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.sendTrackingNumber("00-v1-01", "000030711", { trackingNumber: "87658", courier: "carrierOne" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/oms/pvt/orders/00-v1-01/invoice/000030711");
  });

  test("puts tracking events on an invoice", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ date: "2017-03-29T18:04:31", orderId: "v1-01", receipt: "f67d33a8" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.updateTrackingStatus("v1-01", "000030711", {
      isDelivered: false,
      events: [{ city: "Rio de Janeiro", date: "2015-06-23", description: "Coletado", state: "RJ" }],
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/oms/pvt/orders/v1-01/invoice/000030711/tracking");
  });

  test("deletes the feed configuration without a body", async () => {
    const { fetch, calls } = mockFetch([{ body: "" }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.deleteFeedConfiguration();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/orders/feed/config");
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getFeedConfiguration()).rejects.toThrow();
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
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ orderId: "v1-01", status: "handling" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("vtex_GetOrder", { orderId: "v1-01" }, context);
    expect(result).toEqual({ orderId: "v1-01", status: "handling" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/oms/pvt/orders/v1-01");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("vtex_Missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("vtex_GetOrder", { orderId: "" }, context)).rejects.toThrow();
    await expect(callTool("vtex_GetFeedConfiguration", { extra: 1 }, context)).rejects.toThrow();
  });

  test("cancels an order through the tool registry", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ date: "2019-02-08T13:54:33", orderId: "v1-01", receipt: "535d4581" }) },
    ]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("vtex_CancelOrder", { orderId: "v1-01", reason: "customer request" }, context);
    expect((result as { receipt: string }).receipt).toBe("535d4581");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}").reason).toBe("customer request");
  });
});
