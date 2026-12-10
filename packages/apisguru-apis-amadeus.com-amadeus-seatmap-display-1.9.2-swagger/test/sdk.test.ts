import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SeatmapDisplayClient,
  createClient,
} from "../src/client.js";
import {
  FlightOfferRequestInput,
  GetSeatMapsFromFlightOfferInput,
  GetSeatMapsFromOrderInput,
  MCP_TOOLS,
  createGetSeatMapsFromFlightOfferTool,
  createGetSeatMapsFromOrderTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

const SAMPLE_SEATMAP = {
  data: [
    {
      id: "1",
      type: "seatmap",
      flightOfferId: "1",
      segmentId: "1",
      carrierCode: "AF",
      number: "6201",
      class: "X",
      aircraft: { code: "320" },
      departure: { at: "2023-08-01T06:45:00", iataCode: "NCE", terminal: "2" },
      arrival: { at: "2023-08-01T08:15:00", iataCode: "ORY", terminal: "2" },
      aircraftCabinAmenities: {
        power: { isChargeable: false, powerType: "USB_PORT", usbType: "USB_C" },
        seat: { legSpace: 29, spaceUnit: "INCHES", tilt: "NORMAL" },
        wifi: { isChargeable: true, wifiCoverage: "FULL" },
      },
      availableSeatsCounters: [{ travelerId: "1", value: 116 }],
      decks: [
        {
          deckType: "MAIN",
          deckConfiguration: { endSeatRow: 32, length: 33, width: 7, startSeatRow: 1 },
          facilities: [
            { code: "LA", column: "A", coordinates: { x: 0, y: 0 }, position: "FRONT" },
          ],
          seats: [
            {
              cabin: "ECONOMY",
              characteristicsCodes: ["CH", "A", "W"],
              coordinates: { x: 7, y: 0 },
              number: "7A",
              travelerPricing: [
                {
                  price: { base: "11.00", currency: "EUR", total: "11.00" },
                  seatAvailabilityStatus: "AVAILABLE",
                  travelerId: "1",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
  dictionaries: {
    facilities: { LA: "Lavatory" },
    locations: { NCE: { cityCode: "NCE", countryCode: "FR" } },
    seatCharacteristics: { CH: "Chargeable seats" },
  },
  meta: { count: 1 },
};

const SAMPLE_OFFER_REQUEST = {
  data: [
    {
      id: "1",
      type: "flight-offer",
      source: "GDS",
      itineraries: [
        {
          duration: "PT1H30M",
          segments: [
            {
              id: "1",
              carrierCode: "AF",
              number: "6201",
              duration: "PT1H30M",
              departure: { at: "2023-08-01T06:45:00", iataCode: "NCE", terminal: "2" },
              arrival: { at: "2023-08-01T08:15:00", iataCode: "ORY", terminal: "2" },
              operating: { carrierCode: "AF" },
            },
          ],
        },
      ],
    },
  ],
  included: {
    travelers: {
      "1": { id: "1", dateOfBirth: "1990-01-01", gender: "FEMALE" },
    },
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ errors: [{ status: 500 }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers both OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/shopping/seatmaps");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getSeatmapFromOrder");
    expect(SDK_ENDPOINTS[1]?.method).toBe("POST");
    expect(SDK_ENDPOINTS[1]?.path).toBe("/shopping/seatmaps");
    expect(SDK_ENDPOINTS[1]?.operationId).toBe("getSeatmapFromFlightOffer");
  });

  test("MCP_TOOLS covers both OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(2);
    const get = MCP_TOOLS[0];
    const post = MCP_TOOLS[1];
    expect(get?.method).toBe("GET");
    expect(get?.path).toBe("/shopping/seatmaps");
    expect(get?.operationId).toBe("getSeatmapFromOrder");
    expect(post?.method).toBe("POST");
    expect(post?.path).toBe("/shopping/seatmaps");
    expect(post?.operationId).toBe("getSeatmapFromFlightOffer");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length > 0).toBe(true);
    }
    expect(findTool("get_seatmaps_from_order")?.operationId).toBe("getSeatmapFromOrder");
    expect(findTool("get_seatmaps_from_flight_offer")?.operationId).toBe("getSeatmapFromFlightOffer");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("SeatmapDisplayClient", () => {
  test("getSeatMapsFromOrder sends the order id and auth headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_SEATMAP)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getSeatMapsFromOrder({ flightOrderId: "ORDER1" });

    expect(result.meta?.count).toBe(1);
    expect(result.data[0]?.type).toBe("seatmap");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/shopping/seatmaps");
    expect(url.searchParams.get("flightOrderId")).toBe("ORDER1");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getSeatMapsFromOrder supports the deprecated order id and omits unset params", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_SEATMAP)]);
    const client = new SeatmapDisplayClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.getSeatMapsFromOrder({ flightOrderIdDeprecated: "OLD" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/shopping/seatmaps");
    expect(url.searchParams.get("flight-orderId")).toBe("OLD");
    expect(url.searchParams.has("flightOrderId")).toBe(false);
  });

  test("getSeatMapsFromFlightOffer posts the offer payload with the override header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_SEATMAP)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSeatMapsFromFlightOffer({ body: SAMPLE_OFFER_REQUEST });

    expect(result.data.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers["x-http-method-override"]).toBe("GET");
    expect(call?.headers["content-type"]).toBe("application/vnd.amadeus+json");
    const sent = JSON.parse(call?.body ?? "{}");
    expect(sent.data[0].id).toBe("1");
    expect(sent.included.travelers["1"].gender).toBe("FEMALE");
  });

  test("getSeatMapsFromFlightOffer rejects empty or oversized offer lists", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_SEATMAP)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getSeatMapsFromFlightOffer({ body: { data: [] } })).rejects.toThrow(
      "body.data must contain at least one flight offer"
    );
    const seven = Array.from({ length: 7 }, (_value, index) => ({ id: String(index) }));
    await expect(client.getSeatMapsFromFlightOffer({ body: { data: seven } })).rejects.toThrow(
      "body.data accepts at most 6 flight offers"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_SEATMAP),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getSeatMapsFromOrder({ flightOrderId: "ORDER1" });

    expect(result.data.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_SEATMAP),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getSeatMapsFromOrder();

    expect(result.meta?.count).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 404 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 1797, status: 404, title: "NOT FOUND" }] }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getSeatMapsFromOrder({ flightOrderId: "MISSING" });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(404);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getSeatMapsFromOrder()).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getSeatMapsFromOrder()).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_SEATMAP)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getSeatMapsFromOrder()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_SEATMAP)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getSeatMapsFromOrder()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_seatmaps_from_order handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_SEATMAP)]);
    const tool = createGetSeatMapsFromOrderTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ flightOrderId: "ORDER1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.dictionaries?.facilities?.LA).toBe("Lavatory");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("flightOrderId")).toBe("ORDER1");
  });

  test("get_seatmaps_from_flight_offer handler posts the validated payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_SEATMAP)]);
    const tool = createGetSeatMapsFromFlightOfferTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ body: SAMPLE_OFFER_REQUEST, httpMethodOverride: "GET" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data[0]?.carrierCode).toBe("AF");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers["x-http-method-override"]).toBe("GET");
  });

  test("schemas reject invalid and unknown input", () => {
    expect(GetSeatMapsFromOrderInput.safeParse({ flightOrderId: "" }).success).toBe(false);
    expect(GetSeatMapsFromOrderInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(GetSeatMapsFromOrderInput.safeParse({}).success).toBe(true);
    expect(FlightOfferRequestInput.safeParse({ data: [] }).success).toBe(false);
    expect(FlightOfferRequestInput.safeParse(SAMPLE_OFFER_REQUEST).success).toBe(true);
    expect(
      GetSeatMapsFromFlightOfferInput.safeParse({ body: SAMPLE_OFFER_REQUEST, httpMethodOverride: "PUT" }).success
    ).toBe(false);
  });
});
