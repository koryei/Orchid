import { describe, expect, test } from "bun:test";
import { ApiError, EbayMetadataClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  GetReturnPoliciesInput,
  GetSalesTaxJurisdictionsInput,
  MCP_TOOLS,
  createGetAutomotivePartsCompatibilityPoliciesTool,
  createGetHazardousMaterialsLabelsTool,
  createGetItemConditionPoliciesTool,
  createGetReturnPoliciesTool,
  createGetSalesTaxJurisdictionsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const SALES_TAX_SAMPLE = {
  salesTaxJurisdictions: [{ salesTaxJurisdictionId: "US-CA" }, { salesTaxJurisdictionId: "US-NY" }],
};

const AUTOMOTIVE_SAMPLE = {
  automotivePartsCompatibilityPolicies: [
    {
      categoryId: "100",
      categoryTreeId: "0",
      compatibilityBasedOn: "SPECIFICATION",
      compatibleVehicleTypes: ["CAR_TRUCK"],
      maxNumberOfCompatibleVehicles: 3000,
    },
  ],
};

const HAZMAT_SAMPLE = {
  pictograms: [{ pictogramId: "GHS01", pictogramDescription: "Explosive", pictogramUrl: "https://example.test/ghs01.png" }],
  signalWords: [{ signalWordId: "DANGER", signalWordDescription: "Danger" }],
  statements: [{ statementId: "H200", statementDescription: "Unstable explosive" }],
};

const ITEM_CONDITION_SAMPLE = {
  itemConditionPolicies: [
    {
      categoryId: "9355",
      categoryTreeId: "0",
      itemConditionRequired: true,
      itemConditions: [{ conditionId: "1000", conditionDescription: "New", usage: "RESTRICTED" }],
    },
  ],
};

const RETURN_SAMPLE = {
  returnPolicies: [
    {
      categoryId: "9355",
      categoryTreeId: "0",
      required: true,
      domestic: {
        returnsAcceptanceEnabled: true,
        returnPeriods: [{ unit: "DAY", value: 30 }],
        refundMethods: ["MONEY_BACK"],
      },
      international: { returnsAcceptanceEnabled: false },
    },
  ],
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
    });
    return queue.shift() ?? jsonResponse({ errors: [{ message: "unexpected call" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover all 8 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(8);
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(sdkKeys).toEqual([
      "GET /country/{countryCode}/sales_tax_jurisdiction",
      "GET /marketplace/{marketplace_id}/get_automotive_parts_compatibility_policies",
      "GET /marketplace/{marketplace_id}/get_extended_producer_responsibility_policies",
      "GET /marketplace/{marketplace_id}/get_hazardous_materials_labels",
      "GET /marketplace/{marketplace_id}/get_item_condition_policies",
      "GET /marketplace/{marketplace_id}/get_listing_structure_policies",
      "GET /marketplace/{marketplace_id}/get_negotiated_price_policies",
      "GET /marketplace/{marketplace_id}/get_return_policies",
    ]);
    for (const key of sdkKeys) {
      const [method, path] = key.split(" ");
      const tool = MCP_TOOLS.find((entry) => entry.method === method && entry.path === path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(MCP_TOOLS.length).toBe(8);
    expect(findTool("get_return_policies")?.operationId).toBe("getReturnPolicies");
  });
});

describe("EbayMetadataClient", () => {
  test("getSalesTaxJurisdictions resolves the country path and parses the payload", async () => {
    const mock = makeFetch([jsonResponse(SALES_TAX_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSalesTaxJurisdictions({ countryCode: "US" });

    expect(result.salesTaxJurisdictions?.length).toBe(2);
    expect(result.salesTaxJurisdictions?.[0]?.salesTaxJurisdictionId).toBe("US-CA");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ebay.com");
    expect(url.pathname).toBe("/sell/metadata/v1/country/US/sales_tax_jurisdiction");
    expect(url.search).toBe("");
  });

  test("getAutomotivePartsCompatibilityPolicies sends the filter query and marketplace header", async () => {
    const mock = makeFetch([jsonResponse(AUTOMOTIVE_SAMPLE)]);
    const client = new EbayMetadataClient({ fetch: mock.fetch });
    const result = await client.getAutomotivePartsCompatibilityPolicies({
      marketplaceId: "EBAY_US",
      filter: "categoryIds:{100|101}",
    });

    expect(result.automotivePartsCompatibilityPolicies?.[0]?.maxNumberOfCompatibleVehicles).toBe(3000);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/sell/metadata/v1/marketplace/EBAY_US/get_automotive_parts_compatibility_policies"
    );
    expect(url.searchParams.get("filter")).toBe("categoryIds:{100|101}");
    expect(mock.calls[0]?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
  });

  test("getHazardousMaterialsLabels uses a custom base URL and adds the bearer token", async () => {
    const mock = makeFetch([jsonResponse(HAZMAT_SAMPLE)]);
    const client = createClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/sell/metadata/v1",
      getAccessToken: async () => "token-abc",
    });
    const result = await client.getHazardousMaterialsLabels({ marketplaceId: "EBAY_DE" });

    expect(result.pictograms?.[0]?.pictogramId).toBe("GHS01");
    expect(result.signalWords?.[0]?.signalWordId).toBe("DANGER");
    expect(mock.calls[0]?.url).toBe(
      "https://example.test/sell/metadata/v1/marketplace/EBAY_DE/get_hazardous_materials_labels"
    );
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("getReturnPolicies rejects path traversal in the marketplace id before any request", async () => {
    const mock = makeFetch([jsonResponse(RETURN_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getReturnPolicies({ marketplaceId: "../admin" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("getItemConditionPolicies retries a 503 and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ message: "unavailable" }] }, 503, { "Retry-After": "0" }),
      jsonResponse(ITEM_CONDITION_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getItemConditionPolicies({ marketplaceId: "EBAY_US" });

    expect(result.itemConditionPolicies?.[0]?.itemConditions?.[0]?.conditionId).toBe("1000");
    expect(mock.calls.length).toBe(2);
  });

  test("getListingStructurePolicies throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ message: "bad marketplace" }] }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getListingStructurePolicies({ marketplaceId: "NOPE" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("getNegotiatedPricePolicies throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getNegotiatedPricePolicies({ marketplaceId: "EBAY_US" })).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("getExtendedProducerResponsibilityPolicies rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getExtendedProducerResponsibilityPolicies({
        marketplaceId: "EBAY_FR",
        filter: "categoryIds:{1}",
      })
    ).resolves.toBeDefined();
    expect(mock.calls.length).toBe(1);

    const injected = makeFetch([jsonResponse({})]);
    const injectedClient = createClient({
      fetch: injected.fetch,
      headers: { "X-Test": "a\r\nB: c" },
      baseDelayMs: 1,
    });
    await expect(
      injectedClient.getExtendedProducerResponsibilityPolicies({ marketplaceId: "EBAY_FR" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(injected.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_sales_tax_jurisdictions handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SALES_TAX_SAMPLE)]);
    const tool = createGetSalesTaxJurisdictionsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ countryCode: "CA" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.salesTaxJurisdictions?.[1]?.salesTaxJurisdictionId).toBe("US-NY");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/sell/metadata/v1/country/CA/sales_tax_jurisdiction"
    );
  });

  test("get_automotive_parts_compatibility_policies handler forwards the marketplace id", async () => {
    const mock = makeFetch([jsonResponse(AUTOMOTIVE_SAMPLE)]);
    const tool = createGetAutomotivePartsCompatibilityPoliciesTool({ fetch: mock.fetch });
    const result = await tool.handler({ marketplaceId: "EBAY_AU" });

    expect(result.automotivePartsCompatibilityPolicies?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/sell/metadata/v1/marketplace/EBAY_AU/get_automotive_parts_compatibility_policies"
    );
  });

  test("get_hazardous_materials_labels handler returns the parsed response", async () => {
    const mock = makeFetch([jsonResponse(HAZMAT_SAMPLE)]);
    const tool = createGetHazardousMaterialsLabelsTool({ fetch: mock.fetch });
    const result = await tool.handler({ marketplaceId: "EBAY_US" });

    expect(result.statements?.[0]?.statementId).toBe("H200");
    expect(mock.calls.length).toBe(1);
  });

  test("get_item_condition_policies handler returns the condition policies", async () => {
    const mock = makeFetch([jsonResponse(ITEM_CONDITION_SAMPLE)]);
    const tool = createGetItemConditionPoliciesTool({ fetch: mock.fetch });
    const result = await tool.handler({ marketplaceId: "EBAY_US", filter: "categoryIds:{9355}" });

    expect(result.itemConditionPolicies?.[0]?.itemConditionRequired).toBe(true);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("filter")).toBe("categoryIds:{9355}");
  });

  test("get_return_policies handler resolves the return policy payload", async () => {
    const mock = makeFetch([jsonResponse(RETURN_SAMPLE)]);
    const tool = createGetReturnPoliciesTool({ fetch: mock.fetch });
    const result = await tool.handler({ marketplaceId: "EBAY_GB" });

    expect(result.returnPolicies?.[0]?.domestic?.returnPeriods?.[0]?.value).toBe(30);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/sell/metadata/v1/marketplace/EBAY_GB/get_return_policies"
    );
  });

  test("schemas reject missing required identifiers and unknown properties", () => {
    expect(GetSalesTaxJurisdictionsInput.safeParse({}).success).toBe(false);
    expect(GetSalesTaxJurisdictionsInput.safeParse({ countryCode: "USA" }).success).toBe(false);
    expect(GetReturnPoliciesInput.safeParse({ marketplaceId: "" }).success).toBe(false);
    expect(GetReturnPoliciesInput.safeParse({ marketplaceId: "EBAY_US", unexpected: true }).success).toBe(
      false
    );
    expect(GetReturnPoliciesInput.safeParse({ marketplaceId: "EBAY_US", filter: "categoryIds:{1}" }).success).toBe(
      true
    );
  });
});
