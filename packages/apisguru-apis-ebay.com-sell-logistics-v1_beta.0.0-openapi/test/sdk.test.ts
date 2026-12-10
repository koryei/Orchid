import { describe, expect, test } from "bun:test";
import { ApiError, EbayLogisticsClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  CreateShippingQuoteInput,
  GetShipmentInput,
  MCP_TOOLS,
  createCancelShipmentTool,
  createCreateFromShippingQuoteTool,
  createCreateShippingQuoteTool,
  createDownloadLabelFileTool,
  createGetShipmentTool,
  createGetShippingQuoteTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SHIPPING_QUOTE_SAMPLE = {
  shippingQuoteId: "SQ-1",
  creationDate: "2023-05-01T10:00:00.000Z",
  expirationDate: "2023-05-01T11:00:00.000Z",
  packageSpecification: { weight: { unit: "POUND", value: "2" } },
  rates: [
    {
      rateId: "RATE-1",
      shippingCarrierCode: "USPS",
      shippingServiceCode: "Priority",
      baseShippingCost: { value: "7.50", currency: "USD" },
      additionalOptions: [{ optionType: "INSURANCE", additionalCost: { value: "1.00", currency: "USD" } }],
    },
  ],
};

const SHIPMENT_SAMPLE = {
  shipmentId: "SHIP-1",
  shipmentTrackingNumber: "9400100000000000000000",
  labelDownloadUrl: "https://example.test/label.pdf",
  rate: { rateId: "RATE-1", totalShippingCost: { value: "8.50", currency: "USD" } },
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
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ errors: [{ message: "unexpected call" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover all 6 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /shipment/create_from_shipping_quote",
      "GET /shipment/{shipmentId}",
      "POST /shipment/{shipmentId}/cancel",
      "GET /shipment/{shipmentId}/download_label_file",
      "POST /shipping_quote",
      "GET /shipping_quote/{shippingQuoteId}",
    ]);
    for (const key of keys) {
      const [method, path] = key.split(" ");
      const tool = MCP_TOOLS.find((entry) => entry.method === method && entry.path === path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("create_shipping_quote")?.operationId).toBe("createShippingQuote");
  });
});

describe("EbayLogisticsClient", () => {
  test("createShippingQuote posts the body and the marketplace header", async () => {
    const mock = makeFetch([jsonResponse(SHIPPING_QUOTE_SAMPLE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createShippingQuote(
      {
        shipFrom: { contactAddress: { postalCode: "95125", countryCode: "US" } },
        shipTo: { contactAddress: { postalCode: "10001", countryCode: "US" } },
        packageSpecification: { weight: { unit: "POUND", value: "2" } },
      },
      "EBAY_US"
    );

    expect(result.rates?.[0]?.rateId).toBe("RATE-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ebay.com");
    expect(url.pathname).toBe("/sell/logistics/v1_beta/shipping_quote");
    expect(call?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}").packageSpecification.weight.value).toBe("2");
  });

  test("createFromShippingQuote resolves the fixed path and sends the quote body", async () => {
    const mock = makeFetch([jsonResponse(SHIPMENT_SAMPLE, 201)]);
    const client = new EbayLogisticsClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/sell/logistics/v1_beta",
    });
    const result = await client.createFromShippingQuote({
      shippingQuoteId: "SQ-1",
      rateId: "RATE-1",
      labelSize: '4"x6"',
    });

    expect(result.shipmentId).toBe("SHIP-1");
    expect(mock.calls[0]?.url).toBe(
      "https://example.test/sell/logistics/v1_beta/shipment/create_from_shipping_quote"
    );
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").rateId).toBe("RATE-1");
  });

  test("getShipment encodes the path parameter and adds the bearer token", async () => {
    const mock = makeFetch([jsonResponse(SHIPMENT_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, getAccessToken: async () => "token-123" });
    const result = await client.getShipment("SHIP 1");

    expect(result.shipmentTrackingNumber).toBe("9400100000000000000000");
    expect(mock.calls[0]?.url).toBe("https://api.ebay.com/sell/logistics/v1_beta/shipment/SHIP%201");
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("cancelShipment rejects path traversal before any request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.cancelShipment("../admin")).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("downloadLabelFile requests the label file with the given accept header", async () => {
    const mock = makeFetch([rawResponse("%PDF-1.4 label")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.downloadLabelFile("SHIP-1", "application/pdf");

    expect(result).toBe("%PDF-1.4 label");
    expect(mock.calls[0]?.headers.get("Accept")).toBe("application/pdf");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/sell/logistics/v1_beta/shipment/SHIP-1/download_label_file"
    );
  });

  test("getShippingQuote retries a 429 with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ message: "rate limited" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SHIPPING_QUOTE_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getShippingQuote("SQ-1");

    expect(result.shippingQuoteId).toBe("SQ-1");
    expect(mock.calls.length).toBe(2);
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/sell/logistics/v1_beta/shipping_quote/SQ-1"
    );
  });

  test("createShippingQuote throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ message: "missing field" }] }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.createShippingQuote({}, "EBAY_US")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("getShipment throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getShipment("SHIP-1")).rejects.toBeInstanceOf(ApiError);
  });

  test("getShippingQuote rejects a CRLF header injection attempt", async () => {
    const mock = makeFetch([jsonResponse(SHIPPING_QUOTE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getShippingQuote("SQ-1")).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("create_shipping_quote handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SHIPPING_QUOTE_SAMPLE, 201)]);
    const tool = createCreateShippingQuoteTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ body: {}, marketplaceId: "EBAY_GB" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.expirationDate).toBe("2023-05-01T11:00:00.000Z");
    expect(mock.calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_GB");
  });

  test("create_from_shipping_quote handler posts the rate selection", async () => {
    const mock = makeFetch([jsonResponse(SHIPMENT_SAMPLE, 201)]);
    const tool = createCreateFromShippingQuoteTool({ fetch: mock.fetch });
    const result = await tool.handler({ body: { shippingQuoteId: "SQ-1", rateId: "RATE-1" } });

    expect(result.rate?.totalShippingCost?.value).toBe("8.50");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").shippingQuoteId).toBe("SQ-1");
  });

  test("get_shipment handler forwards the shipment id into the path", async () => {
    const mock = makeFetch([jsonResponse(SHIPMENT_SAMPLE)]);
    const tool = createGetShipmentTool({ fetch: mock.fetch });
    const result = await tool.handler({ shipmentId: "SHIP-1" });

    expect(result.shipmentId).toBe("SHIP-1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/sell/logistics/v1_beta/shipment/SHIP-1"
    );
  });

  test("cancel_shipment handler returns the cancellation status", async () => {
    const mock = makeFetch([
      jsonResponse({
        shipmentId: "SHIP-1",
        cancellation: { cancellationStatus: "CANCEL_REQUESTED", cancellationRequestedDate: "2023-05-02T00:00:00.000Z" },
      }),
    ]);
    const tool = createCancelShipmentTool({ fetch: mock.fetch });
    const result = await tool.handler({ shipmentId: "SHIP-1" });

    expect(result.cancellation?.cancellationStatus).toBe("CANCEL_REQUESTED");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/sell/logistics/v1_beta/shipment/SHIP-1/cancel"
    );
  });

  test("download_label_file handler returns the label payload", async () => {
    const mock = makeFetch([rawResponse("%PDF-1.7")]);
    const tool = createDownloadLabelFileTool({ fetch: mock.fetch });
    const result = await tool.handler({ shipmentId: "SHIP-1" });

    expect(result).toBe("%PDF-1.7");
    expect(mock.calls[0]?.headers.get("Accept")).toBe("application/pdf");
  });

  test("get_shipping_quote handler resolves the quote path", async () => {
    const mock = makeFetch([jsonResponse(SHIPPING_QUOTE_SAMPLE)]);
    const tool = createGetShippingQuoteTool({ fetch: mock.fetch });
    const result = await tool.handler({ shippingQuoteId: "SQ-1" });

    expect(result.rates?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/sell/logistics/v1_beta/shipping_quote/SQ-1"
    );
  });

  test("schemas reject empty identifiers and unknown properties", () => {
    expect(GetShipmentInput.safeParse({ shipmentId: "" }).success).toBe(false);
    expect(GetShipmentInput.safeParse({ shipmentId: "S-1", unexpected: true }).success).toBe(false);
    expect(CreateShippingQuoteInput.safeParse({ body: {} }).success).toBe(false);
    expect(CreateShippingQuoteInput.safeParse({ body: {}, marketplaceId: "EBAY_US" }).success).toBe(true);
  });
});
