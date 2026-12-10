import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

interface MockConfig {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function captureFetch(responses: readonly MockConfig[]): { fetch: FetchLike; captured: CapturedRequest[] } {
  const captured: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers ?? {});
    const body = typeof init?.body === "string" ? init.body : null;
    captured.push({ url, method: init?.method ?? "GET", headers, body });
    const config = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(config.body ?? JSON.stringify({ ok: true }), {
      status: config.status ?? 200,
      headers: { "Content-Type": "application/json", ...(config.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl, captured };
}

function makeClient(fetchImpl: FetchLike, extra: Partial<{ appId: string; appKey: string }> = {}): OrchidClient {
  return createClient({
    baseUrl: "https://api.hetras-certification.net",
    appId: extra.appId ?? "app-id",
    appKey: extra.appKey ?? "app-key",
    maxRetries: 0,
    baseDelayMs: 1,
    fetch: fetchImpl,
  });
}

describe("SDK endpoint manifest", () => {
  test("declares all 19 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("POST /api/booking/v0/bookings");
    expect(keys).toContain(
      "PUT /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/payment_token"
    );
  });
});

describe("OrchidClient requests", () => {
  test("getAddons sends every required query parameter and the auth headers", async () => {
    const { fetch, captured } = captureFetch([{ body: JSON.stringify({ addon_services: [] }) }]);
    const client = makeClient(fetch);
    const result = await client.getAddons({
      hotelId: 42,
      arrivalDate: "2024-01-01",
      departureDate: "2024-01-03",
      channelCode: "WEB",
      adults: "2",
      rooms: "1",
      roomType: "STD",
      ratePlanCode: "BAR",
    });
    expect(result).toEqual({ addon_services: [] });
    expect(captured).toHaveLength(1);
    const request = captured[0];
    expect(request).toBeDefined();
    if (!request) return;
    const url = new URL(request.url);
    expect(url.pathname).toBe("/api/booking/v0/addons");
    expect(url.searchParams.get("hotelId")).toBe("42");
    expect(url.searchParams.get("channelCode")).toBe("WEB");
    expect(url.searchParams.get("roomType")).toBe("STD");
    expect(request.headers.get("App-Id")).toBe("app-id");
    expect(request.headers.get("App-Key")).toBe("app-key");
    expect(request.method).toBe("GET");
  });

  test("getBlock interpolates and encodes the path parameter", async () => {
    const { fetch, captured } = captureFetch([{ body: JSON.stringify({ code: "ABC-TRAVEL 1" }) }]);
    const client = makeClient(fetch);
    await client.getBlock({ blockCode: "ABC-TRAVEL 1" });
    const request = captured[0];
    expect(request).toBeDefined();
    if (!request) return;
    expect(new URL(request.url).pathname).toBe("/api/booking/v0/blocks/ABC-TRAVEL%201");
  });

  test("getBookings joins array filters with commas", async () => {
    const { fetch, captured } = captureFetch([{ body: JSON.stringify({ bookings: [] }) }]);
    const client = makeClient(fetch);
    await client.getBookings({ ratePlanCodes: ["BAR", "FLEX"], channelCodes: ["WEB"], top: 5 });
    const request = captured[0];
    expect(request).toBeDefined();
    if (!request) return;
    const url = new URL(request.url);
    expect(url.searchParams.get("ratePlanCodes")).toBe("BAR,FLEX");
    expect(url.searchParams.get("channelCodes")).toBe("WEB");
    expect(url.searchParams.get("top")).toBe("5");
  });

  test("createBooking posts a JSON body", async () => {
    const { fetch, captured } = captureFetch([
      { status: 201, body: JSON.stringify({ confirmation_id: "CONF-1", reservation_id: 7 }) },
    ]);
    const client = makeClient(fetch);
    const confirmation = await client.createBooking({ sendConfirmation: true }, { hotel_id: 42, rooms: 1 });
    expect(confirmation.confirmation_id).toBe("CONF-1");
    const request = captured[0];
    expect(request).toBeDefined();
    if (!request) return;
    expect(request.method).toBe("POST");
    expect(request.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(request.body ?? "{}")).toEqual({ hotel_id: 42, rooms: 1 });
    expect(new URL(request.url).searchParams.get("sendConfirmation")).toBe("true");
  });

  test("checkOut posts to the reservation sub-resource path", async () => {
    const { fetch, captured } = captureFetch([{ body: JSON.stringify({ _warnings: [] }) }]);
    const client = makeClient(fetch);
    const response = await client.checkOut({ confirmationId: "CONF-9", reservationNumber: 12 });
    expect(response).toEqual({ _warnings: [] });
    const request = captured[0];
    expect(request).toBeDefined();
    if (!request) return;
    expect(request.method).toBe("POST");
    expect(new URL(request.url).pathname).toBe("/api/booking/v0/bookings/CONF-9/reservations/12/check_out");
  });

  test("retries retryable statuses honouring Retry-After", async () => {
    const { fetch, captured } = captureFetch([
      { status: 429, body: JSON.stringify({ error: "slow down" }), headers: { "Retry-After": "0" } },
      { status: 200, body: JSON.stringify({ _count: 3 }) },
    ]);
    const client = createClient({
      baseUrl: "https://api.hetras-certification.net",
      maxRetries: 1,
      baseDelayMs: 1,
      fetch,
    });
    const count = await client.getBookingsCount({ hotelId: 1 });
    expect(count).toEqual({ _count: 3 });
    expect(captured).toHaveLength(2);
  });

  test("throws ApiError with the response status for non-retryable failures", async () => {
    const { fetch } = captureFetch([{ status: 403, body: JSON.stringify({ message: "forbidden" }) }]);
    const client = makeClient(fetch);
    const error = await client
      .getRates({
        hotelId: 1,
        arrivalDate: "2024-02-01",
        departureDate: "2024-02-02",
        channelCode: "WEB",
        adults: "2",
      })
      .then(
        () => null,
        (caught: unknown) => caught
      );
    expect(error).toBeInstanceOf(ApiError);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ message: "forbidden" });
    }
  });

  test("rejects header values containing CRLF sequences", async () => {
    const { fetch, captured } = captureFetch([{ body: JSON.stringify({}) }]);
    const client = createClient({
      baseUrl: "https://api.hetras-certification.net",
      headers: { "X-Evil": "value\r\nInjected: 1" },
      maxRetries: 0,
      fetch,
    });
    await expect(client.getBlocksCount({})).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(captured).toHaveLength(0);
  });

  test("keeps hostile paths on the configured origin", () => {
    const { fetch } = captureFetch([{ body: JSON.stringify({}) }]);
    const client = createClient({ baseUrl: "https://api.hetras-certification.net", fetch });
    const url = client.buildUrl("/api/../../..//evil.example.com/steal");
    expect(url.origin).toBe("https://api.hetras-certification.net");
  });

  test("rejects unsupported protocols", () => {
    const { fetch } = captureFetch([{ body: JSON.stringify({}) }]);
    const client = createClient({ baseUrl: "ftp://api.hetras-certification.net", fetch });
    expect(() => client.buildUrl("/api/booking/v0/rates")).toThrow("Unsupported protocol: ftp:");
  });

  test("requires every path parameter before sending a request", async () => {
    const { fetch, captured } = captureFetch([{ body: JSON.stringify({}) }]);
    const client = makeClient(fetch);
    await expect(client.getBlock({ blockCode: "" })).rejects.toThrow("Missing required path parameter: blockCode");
    expect(captured).toHaveLength(0);
  });
});

describe("MCP tool handlers", () => {
  test("MCP_TOOLS covers every SDK endpoint", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys.size).toBe(19);
    for (const key of sdkKeys) {
      expect(toolKeys.has(key)).toBe(true);
    }
  });

  test("rates_get handler forwards validated input to the SDK", async () => {
    const { fetch, captured } = captureFetch([{ body: JSON.stringify({ room_offers: [] }) }]);
    const server = createMcpServer(makeClient(fetch));
    const result = await server.callTool("rates_get", {
      hotelId: 5,
      arrivalDate: "2024-03-01",
      departureDate: "2024-03-02",
      channelCode: "WEB",
      adults: "2",
      roomType: "STD",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ room_offers: [] }));
    const request = captured[0];
    expect(request).toBeDefined();
    if (!request) return;
    const url = new URL(request.url);
    expect(url.pathname).toBe("/api/booking/v0/rates");
    expect(url.searchParams.get("roomType")).toBe("STD");
  });

  test("handlers reject invalid input through the Zod schema", async () => {
    const { fetch, captured } = captureFetch([{ body: JSON.stringify({}) }]);
    const server = createMcpServer(makeClient(fetch));
    const result = await server.callTool("bookings_get_booking", { confirmationId: "" });
    expect(result.isError).toBe(true);
    expect(captured).toHaveLength(0);
  });

  test("handlers surface API errors as MCP error results", async () => {
    const { fetch } = captureFetch([{ status: 404, body: JSON.stringify({ message: "missing" }) }]);
    const server = createMcpServer(makeClient(fetch));
    const result = await server.callTool("bookings_check_out", {
      confirmationId: "CONF-1",
      reservationNumber: 1,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tool names return an error result", async () => {
    const { fetch } = captureFetch([{ body: JSON.stringify({}) }]);
    const server = createMcpServer(makeClient(fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });

  test("every tool declares a strict schema and an executable handler", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("json responses with malformed payloads are reported as errors", async () => {
    const { fetch } = captureFetch([{ status: 200, body: "{not json" }]);
    const server = createMcpServer(makeClient(fetch));
    const result = await server.callTool("blocks_count", {});
    expect(result.isError).toBe(true);
  });
});
