import { describe, expect, test } from "bun:test";
import { ApiError, EbayAccountClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  MCP_TOOLS,
  createCreateCustomPolicyTool,
  createDeleteFulfillmentPolicyTool,
  createGetAdvertisingEligibilityTool,
  createGetFulfillmentPolicyTool,
  createGetPrivilegesTool,
  createGetSalesTaxTool,
  createUpdateReturnPolicyTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const FULFILLMENT_POLICY = {
  fulfillmentPolicyId: "FP-1",
  name: "Standard shipping",
  marketplaceId: "EBAY_US",
  description: "Ground shipping",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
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
  test("SDK_ENDPOINTS and MCP_TOOLS cover all 36 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(36);
    expect(MCP_TOOLS.length).toBe(36);
    for (const entry of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((candidate) => candidate.method === entry.method && candidate.path === entry.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(tool?.operationId).toBe(entry.operationId);
    }
    const uniqueKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(uniqueKeys.size).toBe(36);
  });

  test("every MCP tool has a unique name and executable handler", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(10);
      expect(typeof tool.handler).toBe("function");
    }
    expect(findTool("get_kyc")?.operationId).toBe("getKYC");
  });
});

describe("EbayAccountClient", () => {
  test("getAdvertisingEligibility sends program_types and the marketplace header", async () => {
    const mock = makeFetch([
      jsonResponse({ advertisingEligibility: [{ programType: "PROMOTED_LISTINGS", status: "ELIGIBLE" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAdvertisingEligibility({
      programTypes: "PROMOTED_LISTINGS",
      marketplaceId: "EBAY_GB",
    });

    expect(result.advertisingEligibility?.[0]?.status).toBe("ELIGIBLE");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ebay.com");
    expect(url.pathname).toBe("/sell/account/v1/advertising_eligibility");
    expect(url.searchParams.get("program_types")).toBe("PROMOTED_LISTINGS");
    expect(call?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_GB");
  });

  test("getCustomPolicy encodes the path parameter and resolves the template", async () => {
    const mock = makeFetch([jsonResponse({ customPolicyId: "CP-1", name: "Compliance" })]);
    const client = new EbayAccountClient({ fetch: mock.fetch, baseUrl: "https://example.test/sell/account/v1" });
    const result = await client.getCustomPolicy({ customPolicyId: "CP 1", marketplaceId: "EBAY_US" });

    expect(result.customPolicyId).toBe("CP-1");
    expect(mock.calls[0]?.url).toBe("https://example.test/sell/account/v1/custom_policy/CP%201");
  });

  test("createReturnPolicy posts a JSON body with the content type header", async () => {
    const mock = makeFetch([jsonResponse({ returnPolicyId: "RP-1" }, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createReturnPolicy({
      body: { name: "30 day returns", marketplaceId: "EBAY_US" },
    });

    expect(result.returnPolicyId).toBe("RP-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: "30 day returns", marketplaceId: "EBAY_US" });
    expect(new URL(call?.url ?? "").pathname).toBe("/sell/account/v1/return_policy");
  });

  test("deleteFulfillmentPolicy resolves a 204 No Content response to undefined", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteFulfillmentPolicy({ fulfillmentPolicyId: "FP-1" });

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/account/v1/fulfillment_policy/FP-1");
  });

  test("getSalesTax rejects path traversal in the jurisdiction id before any request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getSalesTax({ countryCode: "US", jurisdictionId: "../admin" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("getPrivileges parses the payload and adds the bearer token", async () => {
    const mock = makeFetch([
      jsonResponse({
        sellerRegistrationCompleted: true,
        sellingLimit: { amount: { value: "1000.00", currency: "USD" }, quantity: 100 },
      }),
    ]);
    const client = createClient({ fetch: mock.fetch, getAccessToken: async () => "token-123" });
    const result = await client.getPrivileges();

    expect(result.sellerRegistrationCompleted).toBe(true);
    expect(result.sellingLimit?.quantity).toBe(100);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getRateTables retries a 429 with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ message: "rate limited" }] }, 429, { "Retry-After": "0" }),
      jsonResponse({ rateTables: [{ rateTableId: "RT-1", countryCode: "US" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getRateTables({ countryCode: "US" });

    expect(result.rateTables?.[0]?.rateTableId).toBe("RT-1");
    expect(mock.calls.length).toBe(2);
  });

  test("getPaymentPolicy throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ message: "invalid id" }] }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPaymentPolicy({ paymentPolicyId: "bogus" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("getKYC throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getKYC()).rejects.toBeInstanceOf(ApiError);
  });

  test("getSubscription forwards pagination query parameters", async () => {
    const mock = makeFetch([jsonResponse({ subscriptions: [{ subscriptionId: "S-1" }], total: 1 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSubscription({ limit: "5", continuationToken: "abc" });

    expect(result.total).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("continuation_token")).toBe("abc");
  });
});

describe("MCP tool handlers", () => {
  test("get_advertising_eligibility validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ advertisingEligibility: [{ programType: "PROMOTED_LISTINGS" }] })]);
    const tool = createGetAdvertisingEligibilityTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ programTypes: "PROMOTED_LISTINGS" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.advertisingEligibility?.[0]?.programType).toBe("PROMOTED_LISTINGS");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("program_types")).toBe("PROMOTED_LISTINGS");
  });

  test("get_fulfillment_policy forwards the policy id into the path", async () => {
    const mock = makeFetch([jsonResponse(FULFILLMENT_POLICY)]);
    const tool = createGetFulfillmentPolicyTool({ fetch: mock.fetch });
    const result = await tool.handler({ fulfillmentPolicyId: "FP-1" });

    expect(result.name).toBe("Standard shipping");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/account/v1/fulfillment_policy/FP-1");
  });

  test("create_custom_policy sends the body and marketplace header", async () => {
    const mock = makeFetch([jsonResponse({ customPolicyId: "CP-NEW" }, 201)]);
    const tool = createCreateCustomPolicyTool({ fetch: mock.fetch });
    const result = await tool.handler({
      marketplaceId: "EBAY_US",
      body: { name: "Takeback DE", label: "Takeback", policyType: "TAKE_BACK" },
    });

    expect(result.customPolicyId).toBe("CP-NEW");
    expect(mock.calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").policyType).toBe("TAKE_BACK");
  });

  test("update_return_policy performs a PUT with the replacement payload", async () => {
    const mock = makeFetch([jsonResponse({ returnPolicyId: "RP-1", returnsAccepted: true })]);
    const tool = createUpdateReturnPolicyTool({ fetch: mock.fetch });
    const result = await tool.handler({
      returnPolicyId: "RP-1",
      body: { name: "60 day returns", marketplaceId: "EBAY_US" },
    });

    expect(result.returnsAccepted).toBe(true);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").name).toBe("60 day returns");
  });

  test("get_privileges works with an empty strict input object", async () => {
    const mock = makeFetch([jsonResponse({ sellerRegistrationCompleted: false })]);
    const tool = createGetPrivilegesTool({ fetch: mock.fetch });
    const result = await tool.handler({});

    expect(result.sellerRegistrationCompleted).toBe(false);
    expect(mock.calls.length).toBe(1);
  });

  test("get_sales_tax resolves both path parameters", async () => {
    const mock = makeFetch([jsonResponse({ countryCode: "US", salesTaxJurisdictionId: "MO" })]);
    const tool = createGetSalesTaxTool({ fetch: mock.fetch });
    const result = await tool.handler({ countryCode: "US", jurisdictionId: "MO" });

    expect(result.salesTaxJurisdictionId).toBe("MO");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/account/v1/sales_tax/US/MO");
  });

  test("delete_fulfillment_policy handles a 204 response", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tool = createDeleteFulfillmentPolicyTool({ fetch: mock.fetch });
    const result = await tool.handler({ fulfillmentPolicyId: "FP-9" });

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("strict schemas reject empty identifiers and unknown properties", () => {
    const tool = createGetSalesTaxTool();
    expect(tool.inputSchema.safeParse({ countryCode: "", jurisdictionId: "MO" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ countryCode: "US", jurisdictionId: "MO", extra: 1 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ countryCode: "US", jurisdictionId: "MO" }).success).toBe(true);
  });
});
