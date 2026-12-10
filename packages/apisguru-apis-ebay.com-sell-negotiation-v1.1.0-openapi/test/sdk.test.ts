import { describe, expect, it, test } from "bun:test";
import {
  ApiError,
  EbayNegotiationClient,
  SDK_ENDPOINTS,
  createClient,
  type CreateOffersRequest,
} from "../src/client.js";
import {
  FindEligibleItemsInput,
  MCP_TOOLS,
  SendOfferToInterestedBuyersInput,
  createFindEligibleItemsTool,
  createSendOfferToInterestedBuyersTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const ELIGIBLE_SAMPLE = {
  href: "https://api.ebay.com/sell/negotiation/v1/find_eligible_items?limit=10",
  limit: 10,
  offset: 0,
  total: 2,
  eligibleItems: [{ listingId: "L-1" }, { listingId: "L-2" }],
};

const OFFERS_SAMPLE = {
  offers: [
    {
      offerId: "OFFER-1",
      offerStatus: "PENDING",
      offerType: "SELLER_INITIATED",
      message: "Thanks for watching!",
      offeredItems: [{ listingId: "L-1", quantity: 1 }],
    },
  ],
};

const CREATE_OFFERS_BODY: CreateOffersRequest = {
  allowCounterOffer: false,
  message: "Thanks for watching!",
  offerDuration: { unit: "DAY", value: 2 },
  offeredItems: [{ listingId: "L-1", quantity: 1, discountPercentage: "10" }],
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
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ errors: [{ message: "unexpected call" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover all 2 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(sdkKeys).toEqual(["GET /find_eligible_items", "POST /send_offer_to_interested_buyers"]);
    for (const key of sdkKeys) {
      const [method, path] = key.split(" ");
      const tool = MCP_TOOLS.find((entry) => entry.method === method && entry.path === path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("find_eligible_items")?.path).toBe("/find_eligible_items");
    expect(findTool("send_offer_to_interested_buyers")?.operationId).toBe("sendOfferToInterestedBuyers");
  });
});

describe("EbayNegotiationClient", () => {
  test("findEligibleItems sends limit, offset and the marketplace header", async () => {
    const mock = makeFetch([jsonResponse(ELIGIBLE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.findEligibleItems({ limit: "10", offset: "0", marketplaceId: "EBAY_GB" });

    expect(result.eligibleItems?.length).toBe(2);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ebay.com");
    expect(url.pathname).toBe("/sell/negotiation/v1/find_eligible_items");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(call?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_GB");
  });

  test("sendOfferToInterestedBuyers posts the JSON body with the marketplace header", async () => {
    const mock = makeFetch([jsonResponse(OFFERS_SAMPLE)]);
    const client = new EbayNegotiationClient({ fetch: mock.fetch });
    const result = await client.sendOfferToInterestedBuyers({
      marketplaceId: "EBAY_US",
      body: CREATE_OFFERS_BODY,
    });

    expect(result.offers?.[0]?.offerId).toBe("OFFER-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/sell/negotiation/v1/send_offer_to_interested_buyers");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_US");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(CREATE_OFFERS_BODY);
  });

  test("findEligibleItems rejects a missing marketplace id before any request", () => {
    const mock = makeFetch([jsonResponse(ELIGIBLE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.findEligibleItems({ marketplaceId: "" })).toThrow("marketplaceId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("findEligibleItems adds the bearer token to the request headers", async () => {
    const mock = makeFetch([jsonResponse(ELIGIBLE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, getAccessToken: async () => "token-123" });
    await client.findEligibleItems({ marketplaceId: "EBAY_US" });

    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(new URL(mock.calls[0]?.url ?? "").search).toBe("");
  });

  test("sendOfferToInterestedBuyers retries a 429 with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ message: "rate limited" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(OFFERS_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.sendOfferToInterestedBuyers({ marketplaceId: "EBAY_US", body: CREATE_OFFERS_BODY });

    expect(result.offers?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("sendOfferToInterestedBuyers throws ApiError on a 409 conflict without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ errorId: 150020 }] }, 409)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.sendOfferToInterestedBuyers({ marketplaceId: "EBAY_US", body: CREATE_OFFERS_BODY })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  it("findEligibleItems throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.findEligibleItems({ marketplaceId: "EBAY_US" })).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tool handlers", () => {
  test("find_eligible_items handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(ELIGIBLE_SAMPLE)]);
    const tool = createFindEligibleItemsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ limit: "5", marketplaceId: "EBAY_US" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.total).toBe(2);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("limit")).toBe("5");
  });

  test("send_offer_to_interested_buyers handler forwards the offer body", async () => {
    const mock = makeFetch([jsonResponse(OFFERS_SAMPLE)]);
    const tool = createSendOfferToInterestedBuyersTool({ fetch: mock.fetch });
    const result = await tool.handler({ marketplaceId: "EBAY_US", body: CREATE_OFFERS_BODY });

    expect(result.offers?.[0]?.offerStatus).toBe("PENDING");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").offeredItems[0].listingId).toBe("L-1");
  });

  test("schemas reject empty required values and unknown properties", () => {
    expect(FindEligibleItemsInput.safeParse({ marketplaceId: "" }).success).toBe(false);
    expect(FindEligibleItemsInput.safeParse({ marketplaceId: "EBAY_US", unexpected: true }).success).toBe(false);
    expect(SendOfferToInterestedBuyersInput.safeParse({ marketplaceId: "EBAY_US" }).success).toBe(true);
    expect(
      SendOfferToInterestedBuyersInput.safeParse({
        marketplaceId: "EBAY_US",
        body: { message: "hi", offeredItems: [{ listingId: "L-1", bogus: 1 }] },
      }).success
    ).toBe(false);
  });
});
