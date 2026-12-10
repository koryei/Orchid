import { describe, expect, it, test } from "bun:test";
import { ApiError, EbayFulfillmentClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  CreateShippingFulfillmentInput,
  GetOrdersInput,
  GetPaymentDisputeInput,
  MCP_TOOLS,
  createAcceptPaymentDisputeTool,
  createCreateShippingFulfillmentTool,
  createFetchEvidenceContentTool,
  createGetOrderTool,
  createGetOrdersTool,
  createGetPaymentDisputeTool,
  createIssueRefundTool,
  createUploadEvidenceFileTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

const ORDER_SEARCH_SAMPLE = {
  href: "https://apiz.ebay.com/sell/fulfillment/v1/order",
  limit: 50,
  offset: 0,
  total: 1,
  orders: [{ orderId: "12-12345-12345", legacyOrderId: "1234567890", orderFulfillmentStatus: "FULFILLED" }],
};

const ORDER_SAMPLE = {
  orderId: "12-12345-12345",
  creationDate: "2023-05-01T10:00:00.000Z",
  orderFulfillmentStatus: "NOT_STARTED",
  buyer: { username: "buyer_user" },
};

const DISPUTE_SAMPLE = {
  paymentDisputeId: "PD-1",
  orderId: "12-12345-12345",
  paymentDisputeStatus: "ACTION_NEEDED",
  revision: 3,
  amount: { value: "25.00", currency: "USD" },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    return queue.shift() ?? jsonResponse({ errors: [{ message: "unexpected call" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover all 15 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(15);
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(sdkKeys).toEqual([
      "GET /order",
      "GET /order/{orderId}",
      "GET /order/{orderId}/shipping_fulfillment",
      "POST /order/{orderId}/shipping_fulfillment",
      "GET /order/{orderId}/shipping_fulfillment/{fulfillmentId}",
      "POST /order/{order_id}/issue_refund",
      "GET /payment_dispute/{payment_dispute_id}",
      "POST /payment_dispute/{payment_dispute_id}/accept",
      "GET /payment_dispute/{payment_dispute_id}/activity",
      "POST /payment_dispute/{payment_dispute_id}/add_evidence",
      "POST /payment_dispute/{payment_dispute_id}/contest",
      "GET /payment_dispute/{payment_dispute_id}/fetch_evidence_content",
      "POST /payment_dispute/{payment_dispute_id}/update_evidence",
      "POST /payment_dispute/{payment_dispute_id}/upload_evidence_file",
      "GET /payment_dispute_summary",
    ]);
    for (const key of sdkKeys) {
      const [method, path] = key.split(" ");
      const tool = MCP_TOOLS.find((entry) => entry.method === method && entry.path === path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_orders")?.path).toBe("/order");
    expect(findTool("get_payment_dispute_summaries")?.operationId).toBe("getPaymentDisputeSummaries");
  });
});

describe("EbayFulfillmentClient", () => {
  test("getOrders sends filter, limit, offset, orderIds and the marketplace header", async () => {
    const mock = makeFetch([jsonResponse(ORDER_SEARCH_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getOrders({
      filter: "creationdate:[2016-02-21T08:25:43.511Z..]",
      limit: "10",
      offset: "0",
      orderIds: "12-12345-12345",
      marketplaceId: "EBAY_GB",
    });

    expect(result.orders?.[0]?.orderId).toBe("12-12345-12345");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://apiz.ebay.com");
    expect(url.pathname).toBe("/sell/fulfillment/v1/order");
    expect(url.searchParams.get("filter")).toBe("creationdate:[2016-02-21T08:25:43.511Z..]");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("orderIds")).toBe("12-12345-12345");
    expect(call?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_GB");
  });

  test("getOrder encodes the path parameter and resolves the template", async () => {
    const mock = makeFetch([jsonResponse(ORDER_SAMPLE)]);
    const client = new EbayFulfillmentClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/sell/fulfillment/v1",
    });
    const result = await client.getOrder({ orderId: "ORDER 1" });

    expect(result.orderFulfillmentStatus).toBe("NOT_STARTED");
    expect(mock.calls[0]?.url).toBe("https://example.test/sell/fulfillment/v1/order/ORDER%201");
  });

  test("getShippingFulfillment rejects path traversal before any request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getShippingFulfillment({ orderId: "12-1", fulfillmentId: "../admin" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("getPaymentDispute parses the dispute payload and adds the bearer token", async () => {
    const mock = makeFetch([jsonResponse(DISPUTE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, getAccessToken: async () => "token-123" });
    const result = await client.getPaymentDispute({ paymentDisputeId: "PD-1" });

    expect(result.revision).toBe(3);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/sell/fulfillment/v1/payment_dispute/PD-1");
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("createShippingFulfillment posts a JSON body to the order fulfillment path", async () => {
    const mock = makeFetch([jsonResponse({}, 201)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createShippingFulfillment({
      orderId: "12-12345-12345",
      body: { lineItems: [{ lineItemId: "LI-1", quantity: 1 }], trackingNumber: "TRACK-1" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/sell/fulfillment/v1/order/12-12345-12345/shipping_fulfillment"
    );
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(call?.body))).toEqual({
      lineItems: [{ lineItemId: "LI-1", quantity: 1 }],
      trackingNumber: "TRACK-1",
    });
  });

  it("getOrders retries a 429 with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ message: "rate limited" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(ORDER_SEARCH_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getOrders({ filter: "creationdate:[2020-01-01T00:00:00.000Z..]" });

    expect(result.total).toBe(1);
    expect(mock.calls.length).toBe(2);
    expect(new URL(mock.calls[1]?.url ?? "").searchParams.get("filter")).toBe(
      "creationdate:[2020-01-01T00:00:00.000Z..]"
    );
  });

  test("getActivities throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ message: "bad id" }] }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getActivities({ paymentDisputeId: "PD-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("getPaymentDisputeSummaries throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPaymentDisputeSummaries()).rejects.toBeInstanceOf(ApiError);
  });

  test("fetchEvidenceContent returns the raw binary payload as text", async () => {
    const mock = makeFetch([new Response("binary-bytes", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });
    const content = await client.fetchEvidenceContent({
      paymentDisputeId: "PD-1",
      evidenceId: "EV-1",
      fileId: "F-1",
    });

    expect(content).toBe("binary-bytes");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("evidence_id")).toBe("EV-1");
    expect(url.searchParams.get("file_id")).toBe("F-1");
  });
});

describe("MCP tool handlers", () => {
  test("get_orders handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(ORDER_SEARCH_SAMPLE)]);
    const tool = createGetOrdersTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ limit: "5", filter: "orderfulfillmentstatus:{FULFILLED}" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.total).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("limit")).toBe("5");
  });

  test("get_order handler forwards the order id into the path", async () => {
    const mock = makeFetch([jsonResponse(ORDER_SAMPLE)]);
    const tool = createGetOrderTool({ fetch: mock.fetch });
    const result = await tool.handler({ orderId: "12-12345-12345" });

    expect(result.buyer?.username).toBe("buyer_user");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/fulfillment/v1/order/12-12345-12345");
  });

  test("create_shipping_fulfillment handler posts the payload", async () => {
    const mock = makeFetch([jsonResponse({}, 201)]);
    const tool = createCreateShippingFulfillmentTool({ fetch: mock.fetch });
    await tool.handler({
      orderId: "12-12345-12345",
      body: { lineItems: [{ lineItemId: "LI-1", quantity: 2 }], shippingCarrierCode: "USPS" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(JSON.parse(String(call?.body))).toEqual({
      lineItems: [{ lineItemId: "LI-1", quantity: 2 }],
      shippingCarrierCode: "USPS",
    });
  });

  test("issue_refund handler returns the refund status", async () => {
    const mock = makeFetch([jsonResponse({ refundId: "R-1", refundStatus: "PENDING" })]);
    const tool = createIssueRefundTool({ fetch: mock.fetch });
    const result = await tool.handler({
      orderId: "12-12345-12345",
      body: { reasonForRefund: "BUYER_CANCEL", orderLevelRefundAmount: { value: "5.00", currency: "USD" } },
    });

    expect(result.refundStatus).toBe("PENDING");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/sell/fulfillment/v1/order/12-12345-12345/issue_refund"
    );
  });

  test("get_payment_dispute handler resolves the dispute path", async () => {
    const mock = makeFetch([jsonResponse(DISPUTE_SAMPLE)]);
    const tool = createGetPaymentDisputeTool({ fetch: mock.fetch });
    const result = await tool.handler({ paymentDisputeId: "PD-1" });

    expect(result.paymentDisputeStatus).toBe("ACTION_NEEDED");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/fulfillment/v1/payment_dispute/PD-1");
  });

  test("accept_payment_dispute and fetch_evidence_content handlers hit their endpoints", async () => {
    const mock = makeFetch([new Response(null, { status: 204 }), new Response("evidence", { status: 200 })]);
    const accept = createAcceptPaymentDisputeTool({ fetch: mock.fetch });
    await accept.handler({ paymentDisputeId: "PD-1", body: { revision: 3 } });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/fulfillment/v1/payment_dispute/PD-1/accept");
    expect(JSON.parse(String(mock.calls[0]?.body))).toEqual({ revision: 3 });

    const fetchEvidence = createFetchEvidenceContentTool({ fetch: mock.fetch });
    const content = await fetchEvidence.handler({ paymentDisputeId: "PD-1", evidenceId: "EV-1", fileId: "F-1" });
    expect(content).toBe("evidence");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/sell/fulfillment/v1/payment_dispute/PD-1/fetch_evidence_content"
    );
  });

  test("upload_evidence_file handler sends multipart form data", async () => {
    const mock = makeFetch([jsonResponse({ fileId: "F-9" })]);
    const tool = createUploadEvidenceFileTool({ fetch: mock.fetch });
    const result = await tool.handler({ paymentDisputeId: "PD-1", file: "png-bytes", fileName: "proof.png" });

    expect(result.fileId).toBe("F-9");
    expect(mock.calls[0]?.body).toBeInstanceOf(FormData);
    const form = mock.calls[0]?.body as FormData;
    expect(form.get("file")).toBeInstanceOf(Blob);
  });

  test("upload_evidence_file handler accepts raw bytes", async () => {
    const mock = makeFetch([jsonResponse({ fileId: "F-10" })]);
    const tool = createUploadEvidenceFileTool({ fetch: mock.fetch });
    const result = await tool.handler({
      paymentDisputeId: "PD-1",
      file: new Uint8Array([1, 2, 3]),
    });

    expect(result.fileId).toBe("F-10");
    const form = mock.calls[0]?.body as FormData;
    expect(form.get("file")).toBeInstanceOf(Blob);
  });

  test("schemas reject empty required identifiers and unknown properties", () => {
    expect(GetPaymentDisputeInput.safeParse({ paymentDisputeId: "" }).success).toBe(false);
    expect(GetPaymentDisputeInput.safeParse({ paymentDisputeId: "PD-1", unexpected: true }).success).toBe(false);
    expect(GetOrdersInput.safeParse({ limit: "10" }).success).toBe(true);
    expect(CreateShippingFulfillmentInput.safeParse({ orderId: "12-1", body: { bogus: 1 } }).success).toBe(false);
  });
});
