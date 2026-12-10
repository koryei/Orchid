import { describe, expect, test } from "bun:test";
import { ApiError, ImpalaClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  CreateBookingInput,
  ListHotelsInput,
  MCP_TOOLS,
  createCancelBookingTool,
  createListHotelsTool,
  createRetrieveBookingTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const BOOKING = {
  bookingId: "IM-0199-00000103",
  status: "ACCEPTED",
  start: "2020-10-21",
  end: "2020-10-24",
  hotel: { hotelId: "60a06628-2c71-44bf-9685-efbd2df4179e", name: "Impala Minimalist Palace" },
  bookedRooms: [],
  contact: {
    contactId: "3c8aa2ff-5e5e-4f23-bcfc-9036ba818a84",
    email: "jocelin.carreon.crespo@example.com",
    firstName: "Jocelín",
    lastName: "Carreón Sample",
  },
  notes: { fromGuest: "I am travelling with my family", fromSeller: "" },
  createdAt: "2020-10-20T12:38:22Z",
  updatedAt: "2020-10-22T20:12:33Z",
};

const HOTEL = {
  hotelId: "0e25533a-2db2-4894-9db1-4c1ff92d798c",
  name: "Impala All-Inclusive Always Available Resort",
  starRating: 5,
  currency: "GBP",
  roomTypes: [],
};

const RATE_PLAN = {
  ratePlanId: 6,
  hotelId: "55b6ae0d-2de3-4ec4-b8b5-042a7003cd87",
  description: "BREAKFAST,NON_REFUNDABLE",
  roomTypes: [],
};

const PAGINATION = { count: 1, total: 1, next: null, prev: null };

const ALL_ENDPOINTS: readonly (readonly [string, string])[] = [
  ["GET", "/bookings"],
  ["POST", "/bookings"],
  ["GET", "/bookings/{bookingId}"],
  ["PUT", "/bookings/{bookingId}"],
  ["DELETE", "/bookings/{bookingId}"],
  ["PUT", "/bookings/{bookingId}/booking-contact"],
  ["GET", "/hotels"],
  ["GET", "/hotels/{hotelId}"],
  ["GET", "/hotels/{hotelId}/rate-plans"],
  ["GET", "/hotels/{hotelId}/rate-plans/{ratePlanId}"],
];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI path and method", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const [method, path] of ALL_ENDPOINTS) {
      expect(sdkKeys.has(`${method} ${path}`)).toBe(true);
    }
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers every OpenAPI path and method with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(10);
    const toolKeys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    for (const [method, path] of ALL_ENDPOINTS) {
      expect(toolKeys.has(`${method} ${path}`)).toBe(true);
    }
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
    }
  });
});

describe("ImpalaClient", () => {
  test("sends the api key header and lists bookings with deep-object filters", async () => {
    const mock = makeFetch([jsonResponse({ data: [BOOKING], pagination: PAGINATION })]);
    const client = createClient({ fetch: mock.fetch, apiKey: "sandbox-key" });
    const result = await client.listBookings({
      start: { gte: "2021-12-10", lte: "2021-12-20" },
      size: 20,
      sortBy: "createdAt:desc",
    });

    expect(result.data[0]?.bookingId).toBe("IM-0199-00000103");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("x-api-key")).toBe("sandbox-key");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.impala.travel");
    expect(url.pathname).toBe("/v1/bookings");
    expect(url.searchParams.get("start[gte]")).toBe("2021-12-10");
    expect(url.searchParams.get("start[lte]")).toBe("2021-12-20");
    expect(url.searchParams.get("size")).toBe("20");
    expect(url.searchParams.get("sortBy")).toBe("createdAt:desc");
  });

  test("creates a booking with a JSON body", async () => {
    const mock = makeFetch([jsonResponse(BOOKING, 202)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createBooking({
      start: "2019-08-24",
      end: "2019-08-26",
      bookingContact: { firstName: "Jocelín", lastName: "Sample", email: "a@example.com" },
      rooms: [{ rateId: "rate-1", adults: 2 }],
    });

    expect(result.status).toBe("ACCEPTED");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("content-type")).toBe("application/json");
    const body = JSON.parse(call?.body ?? "{}");
    expect(body.rooms[0].rateId).toBe("rate-1");
  });

  test("retrieves a booking by encoded path parameter", async () => {
    const mock = makeFetch([jsonResponse(BOOKING)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    const result = await client.retrieveBooking("IM-0199-00000103/../secret");

    expect(result.bookingId).toBe("IM-0199-00000103");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/bookings/IM-0199-00000103%2F..%2Fsecret");
  });

  test("updates a booking with the version timestamp", async () => {
    const mock = makeFetch([jsonResponse(BOOKING)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateBooking("IM-1", {
      start: "2019-08-24",
      end: "2019-08-26",
      bookingContact: { firstName: "A", lastName: "B", email: "a@example.com" },
      rooms: [{ rateId: "rate-1", adults: 2 }],
      updateBookingVersionAtTimestamp: "2020-12-20T11:01:30.745Z",
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    const body = JSON.parse(call?.body ?? "{}");
    expect(body.updateBookingVersionAtTimestamp).toBe("2020-12-20T11:01:30.745Z");
  });

  test("cancels a booking with DELETE", async () => {
    const mock = makeFetch([
      jsonResponse({ ...BOOKING, status: "CANCELLED", cancellation: { fee: { type: "NONE" } } }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.cancelBooking("IM-1");

    expect(result.status).toBe("CANCELLED");
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/bookings/IM-1");
  });

  test("updates a booking contact", async () => {
    const mock = makeFetch([jsonResponse(BOOKING)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateBookingContact("IM-1", {
      bookingContact: { firstName: "A", lastName: "B", email: "a@example.com" },
      updateBookingVersionAtTimestamp: "2021-06-20T11:01:30.745Z",
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(new URL(call?.url ?? "").pathname).toBe("/v1/bookings/IM-1/booking-contact");
  });

  test("lists hotels with geo filters and comma-joined hotel ids", async () => {
    const mock = makeFetch([jsonResponse({ data: [HOTEL], pagination: PAGINATION })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listHotels({
      latitude: 58.386186,
      longitude: -9.952549,
      radius: 25000,
      starRating: { gte: 4 },
      hotelIds: ["id-a", "id-b"],
    });

    expect(result.data[0]?.hotelId).toBe(HOTEL.hotelId);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("latitude")).toBe("58.386186");
    expect(url.searchParams.get("starRating[gte]")).toBe("4");
    expect(url.searchParams.get("hotelIds")).toBe("id-a,id-b");
  });

  test("retrieves a hotel with availability dates", async () => {
    const mock = makeFetch([jsonResponse(HOTEL)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.retrieveHotel("hotel-1", {
      start: "2021-05-20",
      end: "2021-05-22",
    });

    expect(result.name).toContain("Impala");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/hotels/hotel-1");
    expect(url.searchParams.get("start")).toBe("2021-05-20");
    expect(url.searchParams.get("end")).toBe("2021-05-22");
  });

  test("lists rate plans for a hotel", async () => {
    const mock = makeFetch([jsonResponse({ data: [RATE_PLAN], pagination: PAGINATION })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRatePlansForHotel("hotel-1", {
      roomId: "room-1",
      updatedAt: { gte: "2022-11-04T15:56:37.000Z" },
      size: 40,
    });

    expect(result.data[0]?.ratePlanId).toBe(6);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/hotels/hotel-1/rate-plans");
    expect(url.searchParams.get("roomId")).toBe("room-1");
    expect(url.searchParams.get("updatedAt[gte]")).toBe("2022-11-04T15:56:37.000Z");
    expect(url.searchParams.get("size")).toBe("40");
  });

  test("lists a single rate plan by numeric id", async () => {
    const mock = makeFetch([jsonResponse(RATE_PLAN)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRatePlanForHotelForRatePlanId("hotel-1", 112, {
      roomTypeId: "room-1",
    });

    expect(result.ratePlanId).toBe(6);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/hotels/hotel-1/rate-plans/112");
    expect(url.searchParams.get("roomTypeId")).toBe("room-1");
  });

  test("retries a 429 response honoring Retry-After before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ data: [], pagination: PAGINATION }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listBookings();

    expect(result.data.length).toBe(0);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse(HOTEL),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.retrieveHotel("hotel-1");

    expect(result.hotelId).toBe(HOTEL.hotelId);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "No API key found in request" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.listBookings().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listHotels()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = new ImpalaClient({
      fetch: mock.fetch,
      headers: { "x-trace": "value\r\nInjected: 1" },
    });

    await expect(client.listHotels()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listHotels()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool has a distinct name", () => {
    const names = new Set(MCP_TOOLS.map((entry) => entry.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    expect(findTool("create_booking")?.method).toBe("POST");
    expect(findTool("missing_tool")).toBeUndefined();
  });

  test("list_hotels handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ data: [HOTEL], pagination: PAGINATION })]);
    const tool = createListHotelsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ country: { eq: "GBR" }, size: 10 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data[0]?.name).toContain("Impala");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("country[eq]")).toBe("GBR");
    expect(url.searchParams.get("size")).toBe("10");
  });

  test("retrieve_booking handler reaches the booking path", async () => {
    const mock = makeFetch([jsonResponse(BOOKING)]);
    const tool = createRetrieveBookingTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ bookingId: "IM-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.bookingId).toBe("IM-0199-00000103");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/bookings/IM-1");
  });

  test("cancel_booking handler issues a DELETE", async () => {
    const mock = makeFetch([jsonResponse({ ...BOOKING, status: "CANCELLED" })]);
    const tool = createCancelBookingTool({ fetch: mock.fetch });
    const result = await tool.handler({ bookingId: "IM-1" });

    expect(result.status).toBe("CANCELLED");
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("create_booking schema rejects an empty room list", () => {
    const parsed = CreateBookingInput.safeParse({
      start: "2019-08-24",
      end: "2019-08-26",
      bookingContact: { firstName: "A", lastName: "B", email: "a@example.com" },
      rooms: [],
    });
    expect(parsed.success).toBe(false);
  });

  test("list_hotels schema rejects unknown properties", () => {
    expect(ListHotelsInput.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("list_hotels schema enforces latitude bounds", () => {
    expect(ListHotelsInput.safeParse({ latitude: 91 }).success).toBe(false);
    expect(ListHotelsInput.safeParse({ latitude: 45 }).success).toBe(true);
  });
});
