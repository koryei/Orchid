import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HotelSearchClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetMultiHotelOffersInput,
  GetOfferPricingInput,
  MCP_TOOLS,
  createGetMultiHotelOffersTool,
  createGetOfferPricingTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_OFFERS = {
  data: {
    available: true,
    hotel: {
      chainCode: "MC",
      cityCode: "LON",
      dupeId: "700031300",
      hotelId: "MCLONGHM",
      name: "JW Marriott Grosvenor House London",
    },
    offers: [
      {
        checkInDate: "2023-11-22",
        checkOutDate: "2023-11-23",
        guests: { adults: 1 },
        id: "TSXOJ6LFQ2",
        price: { base: "716.00", currency: "GBP", total: "716.00" },
        rateCode: "V  ",
        room: { type: "ELE", typeEstimated: { bedType: "DOUBLE", beds: 1 } },
      },
    ],
    self: "https://test.api.amadeus.com/v3/shopping/hotel-offers?hotelIds=MCLONGHM",
    type: "hotel-offers",
  },
};

const SAMPLE_PRICING = {
  data: {
    available: true,
    hotel: { hotelId: "MCLONGHM", name: "JW MARRIOTT GROSVENOR HOUSE" },
    offers: [
      {
        id: "TSXOJ6LFQ2",
        price: { base: "716.00", currency: "GBP", total: "716.00" },
        rateCode: "V  ",
        room: { type: "ELE" },
      },
    ],
    type: "hotel-offers",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/vnd.amadeus+json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/vnd.amadeus+json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({ url: String(input), method: init?.method ?? "GET", headers });
    return queue.shift() ?? jsonResponse({ errors: [{ status: 500 }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /shopping/hotel-offers");
    expect(keys).toContain("GET /shopping/hotel-offers/{offerId}");
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["getMultiHotelOffers", "getOfferPricing"]);
  });

  test("MCP_TOOLS covers every OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length > 0).toBe(true);
    }
    expect(findTool("get_multi_hotel_offers")?.path).toBe("/shopping/hotel-offers");
    expect(findTool("get_offer_pricing")?.path).toBe("/shopping/hotel-offers/{offerId}");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("HotelSearchClient", () => {
  test("getMultiHotelOffers sends every query parameter and auth headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_OFFERS)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getMultiHotelOffers({
      hotelIds: ["MCLONGHM", "ADPAR001"],
      adults: 2,
      checkInDate: "2023-11-22",
      checkOutDate: "2023-11-23",
      countryOfResidence: "GB",
      roomQuantity: 2,
      priceRange: "100-300",
      currency: "GBP",
      paymentPolicy: "NONE",
      boardType: "BREAKFAST",
      includeClosed: false,
      bestRateOnly: true,
      lang: "EN",
    });

    expect(result.data?.hotel?.hotelId).toBe("MCLONGHM");
    expect(result.data?.offers?.[0]?.id).toBe("TSXOJ6LFQ2");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v3/shopping/hotel-offers");
    expect(url.searchParams.get("hotelIds")).toBe("MCLONGHM,ADPAR001");
    expect(url.searchParams.get("adults")).toBe("2");
    expect(url.searchParams.get("roomQuantity")).toBe("2");
    expect(url.searchParams.get("checkInDate")).toBe("2023-11-22");
    expect(url.searchParams.get("checkOutDate")).toBe("2023-11-23");
    expect(url.searchParams.get("countryOfResidence")).toBe("GB");
    expect(url.searchParams.get("priceRange")).toBe("100-300");
    expect(url.searchParams.get("currency")).toBe("GBP");
    expect(url.searchParams.get("paymentPolicy")).toBe("NONE");
    expect(url.searchParams.get("boardType")).toBe("BREAKFAST");
    expect(url.searchParams.get("includeClosed")).toBe("false");
    expect(url.searchParams.get("bestRateOnly")).toBe("true");
    expect(url.searchParams.get("lang")).toBe("EN");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getMultiHotelOffers omits optional parameters when unset", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_OFFERS)]);
    const client = new HotelSearchClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3" });
    await client.getMultiHotelOffers({ hotelIds: ["MCLONGHM"] });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/shopping/hotel-offers");
    expect(url.searchParams.get("hotelIds")).toBe("MCLONGHM");
    expect(url.searchParams.has("adults")).toBe(false);
    expect(url.searchParams.has("lang")).toBe(false);
    expect(mock.calls[0]?.headers.authorization).toBeUndefined();
  });

  test("getMultiHotelOffers validates hotelIds, dates, currency and occupancy", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_OFFERS)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getMultiHotelOffers({ hotelIds: [] })).rejects.toThrow(
      "hotelIds must contain between 1 and 20 property codes"
    );
    await expect(client.getMultiHotelOffers({ hotelIds: ["short"] })).rejects.toThrow("Invalid hotel id: short");
    await expect(
      client.getMultiHotelOffers({ hotelIds: ["MCLONGHM"], checkInDate: "22-11-2023" })
    ).rejects.toThrow("Invalid date: 22-11-2023");
    await expect(
      client.getMultiHotelOffers({ hotelIds: ["MCLONGHM"], countryOfResidence: "gb" })
    ).rejects.toThrow("countryOfResidence must be an ISO 3166-1 alpha-2 code");
    await expect(client.getMultiHotelOffers({ hotelIds: ["MCLONGHM"], currency: "GB" })).rejects.toThrow(
      "currency must be an ISO 4217 alpha-3 code"
    );
    await expect(client.getMultiHotelOffers({ hotelIds: ["MCLONGHM"], lang: "toolong!" })).rejects.toThrow(
      "lang must be an ISO language code"
    );
    await expect(client.getMultiHotelOffers({ hotelIds: ["MCLONGHM"], priceRange: "abc" })).rejects.toThrow(
      "priceRange must look like 200-300, -300 or 100"
    );
    await expect(client.getMultiHotelOffers({ hotelIds: ["MCLONGHM"], adults: 12 })).rejects.toThrow(
      "adults and roomQuantity must be integers between 1 and 9"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("getOfferPricing interpolates the offerId path parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PRICING)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getOfferPricing({ offerId: "TSXOJ6LFQ2", lang: "fr-FR" });

    expect(result.data?.offers?.[0]?.price.currency).toBe("GBP");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/shopping/hotel-offers/TSXOJ6LFQ2");
    expect(url.searchParams.get("lang")).toBe("fr-FR");
  });

  test("getOfferPricing rejects unsafe offerIds and path traversal", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PRICING)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getOfferPricing({ offerId: "abc/def" })).rejects.toThrow("offerId must match");
    await expect(client.getOfferPricing({ offerId: "" })).rejects.toThrow("offerId must match");
    await expect(client.getOfferPricing({ offerId: "TSXOJ6LFQ2", lang: "!" })).rejects.toThrow(
      "lang must be an ISO language code"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_OFFERS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getMultiHotelOffers({ hotelIds: ["MCLONGHM"] });

    expect(result.data?.available).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_PRICING),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getOfferPricing({ offerId: "TSXOJ6LFQ2" });

    expect(result.data?.hotel?.hotelId).toBe("MCLONGHM");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 392, status: 400, title: "INVALID HOTEL CODE" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getMultiHotelOffers({ hotelIds: ["ZZZZZZZZ"] });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect((apiError.body as { errors: { code: number }[] }).errors[0]?.code).toBe(392);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getOfferPricing({ offerId: "TSXOJ6LFQ2" })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getMultiHotelOffers({ hotelIds: ["MCLONGHM"] })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_OFFERS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getMultiHotelOffers({ hotelIds: ["MCLONGHM"] })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_OFFERS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getMultiHotelOffers({ hotelIds: ["MCLONGHM"] })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_multi_hotel_offers handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_OFFERS)]);
    const tool = createGetMultiHotelOffersTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ hotelIds: ["MCLONGHM"], adults: 1 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.hotel?.cityCode).toBe("LON");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("hotelIds")).toBe("MCLONGHM");
    expect(url.searchParams.get("adults")).toBe("1");
  });

  test("get_offer_pricing handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PRICING)]);
    const tool = createGetOfferPricingTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ offerId: "TSXOJ6LFQ2" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.offers?.[0]?.id).toBe("TSXOJ6LFQ2");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/shopping/hotel-offers/TSXOJ6LFQ2");
  });

  test("schemas reject invalid and unknown input", () => {
    expect(GetMultiHotelOffersInput.safeParse({ hotelIds: [] }).success).toBe(false);
    expect(GetMultiHotelOffersInput.safeParse({ hotelIds: ["MCLONGH"] }).success).toBe(false);
    expect(GetMultiHotelOffersInput.safeParse({ hotelIds: ["MCLONGHM"], adults: 0 }).success).toBe(false);
    expect(GetMultiHotelOffersInput.safeParse({ hotelIds: ["MCLONGHM"], paymentPolicy: "OTHER" }).success).toBe(
      false
    );
    expect(GetMultiHotelOffersInput.safeParse({ hotelIds: ["MCLONGHM"], unexpected: true }).success).toBe(false);
    expect(GetMultiHotelOffersInput.safeParse({ hotelIds: ["MCLONGHM"] }).success).toBe(true);
    expect(GetOfferPricingInput.safeParse({ offerId: "lower-case" }).success).toBe(false);
    expect(GetOfferPricingInput.safeParse({ offerId: "TSXOJ6LFQ2", lang: "!" }).success).toBe(false);
    expect(GetOfferPricingInput.safeParse({ offerId: "TSXOJ6LFQ2" }).success).toBe(true);
  });
});
