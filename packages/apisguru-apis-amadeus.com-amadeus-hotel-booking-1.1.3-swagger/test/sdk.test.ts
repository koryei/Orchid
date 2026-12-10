import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HotelBookingClient,
  SDK_ENDPOINTS,
  createClient,
  type BookingPayload,
} from "../src/client.js";
import {
  CreateBookingInput,
  MCP_TOOLS,
  createCreateBookingTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

const VALID_BOOKING: BookingPayload = {
  data: {
    offerId: "NRPQNQBOJM",
    guests: [
      {
        name: { firstName: "BOB", lastName: "SMITH", title: "MR" },
        contact: { email: "bob.smith@email.com", phone: "+33679278416" },
      },
    ],
    payments: [
      {
        method: "creditCard",
        card: { vendorCode: "VI", cardNumber: "0000000000000000", expiryDate: "2026-01" },
      },
    ],
  },
};

const SAMPLE_BOOKED = {
  data: [
    {
      type: "hotel-booking",
      id: "XD_8138319951754",
      providerConfirmationId: "8138319951754",
      associatedRecords: [{ originSystemCode: "GDS", reference: "QVH2BX" }],
    },
  ],
  warnings: [{ code: 1, title: "SOMETHING" }],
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
  test("SDK_ENDPOINTS covers the OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("POST");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/booking/hotel-bookings");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("createBooking");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("POST");
    expect(tool?.path).toBe("/booking/hotel-bookings");
    expect(tool?.operationId).toBe("createBooking");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description ?? "").length).toBeGreaterThan(0);
    expect(findTool("create_hotel_booking")?.operationId).toBe("createBooking");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("HotelBookingClient", () => {
  test("createBooking posts the payload with headers and auth", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_BOOKED, 201)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.createBooking({
      body: VALID_BOOKING,
      amaClientRef: "REF_01",
      acceptEncoding: "gzip",
    });

    expect(result.data?.[0]?.providerConfirmationId).toBe("8138319951754");
    expect(result.data?.[0]?.associatedRecords?.[0]?.reference).toBe("QVH2BX");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/booking/hotel-bookings");
    expect(url.search).toBe("");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
    expect(call?.headers["ama-client-ref"]).toBe("REF_01");
    expect(call?.headers["accept-encoding"]).toBe("gzip");
    expect(call?.headers["content-type"]).toBe("application/vnd.amadeus+json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(VALID_BOOKING);
  });

  test("createBooking omits optional headers when not provided", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_BOOKED, 201)]);
    const client = new HotelBookingClient({ fetch: mock.fetch, baseUrl: "https://example.test/v2" });

    await client.createBooking({ body: VALID_BOOKING });

    const call = mock.calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v2/booking/hotel-bookings");
    expect(call?.headers["ama-client-ref"]).toBeUndefined();
    expect(call?.headers["accept-encoding"]).toBeUndefined();
    expect(call?.headers.authorization).toBeUndefined();
  });

  test("createBooking validates the booking payload before any request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_BOOKED, 201)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.createBooking({ body: { data: { offerId: "ABC", guests: [] } } })
    ).rejects.toThrow("guests is required");
    await expect(
      client.createBooking({
        body: {
          data: {
            offerId: "ABC",
            guests: [
              { name: { firstName: "BOB", lastName: "SMITH" }, contact: { email: "nope", phone: "+33679278416" } },
            ],
          },
        },
      })
    ).rejects.toThrow("guest contact email is invalid");
    await expect(
      client.createBooking({
        body: {
          data: {
            offerId: "ABC",
            guests: [
              { name: { firstName: "BOB", lastName: "SMITH" }, contact: { email: "bob@email.com", phone: "123" } },
            ],
          },
        },
      })
    ).rejects.toThrow("guest contact phone is invalid");
    await expect(client.createBooking({ body: VALID_BOOKING, amaClientRef: "bad ref" })).rejects.toThrow(
      "amaClientRef is invalid"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_BOOKED, 201),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.createBooking({ body: VALID_BOOKING });

    expect(result.data?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_BOOKED, 201),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.createBooking({ body: VALID_BOOKING });

    expect(result.data?.[0]?.id).toBe("XD_8138319951754");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 477, status: 400, title: "INVALID FORMAT" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.createBooking({ body: VALID_BOOKING });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect((apiError.body as { errors: Array<{ code: number }> }).errors[0]?.code).toBe(477);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 201 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json", 201)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.createBooking({ body: VALID_BOOKING })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.createBooking({ body: VALID_BOOKING })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_BOOKED, 201)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.createBooking({ body: VALID_BOOKING })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_BOOKED, 201)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.createBooking({ body: VALID_BOOKING })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("create_hotel_booking handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_BOOKED, 201)]);
    const tool = createCreateBookingTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      data: VALID_BOOKING.data,
      amaClientRef: "REF_02",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.[0]?.type).toBe("hotel-booking");
    const call = mock.calls[0];
    expect(new URL(call?.url ?? "").pathname).toBe("/v1/booking/hotel-bookings");
    expect(call?.headers["ama-client-ref"]).toBe("REF_02");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ data: VALID_BOOKING.data });
  });

  test("schemas reject invalid and unknown input", () => {
    expect(CreateBookingInput.safeParse({ data: { ...VALID_BOOKING.data, guests: [] } }).success).toBe(false);
    expect(
      CreateBookingInput.safeParse({
        data: {
          offerId: "lowercase",
          guests: VALID_BOOKING.data.guests,
        },
      }).success
    ).toBe(false);
    expect(
      CreateBookingInput.safeParse({
        data: VALID_BOOKING.data,
        acceptEncoding: "br",
      }).success
    ).toBe(false);
    expect(
      CreateBookingInput.safeParse({
        data: VALID_BOOKING.data,
        unexpected: true,
      }).success
    ).toBe(false);
    expect(
      CreateBookingInput.safeParse({
        data: {
          ...VALID_BOOKING.data,
          guests: [
            {
              name: { firstName: "BOB", lastName: "SMITH" },
              contact: { email: "bob.smith@email.com", phone: "not-a-phone" },
            },
          ],
        },
      }).success
    ).toBe(false);
    expect(CreateBookingInput.safeParse({ data: VALID_BOOKING.data }).success).toBe(true);
  });
});
