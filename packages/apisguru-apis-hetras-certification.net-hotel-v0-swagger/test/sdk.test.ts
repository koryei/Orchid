import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const EXPECTED_ENDPOINTS: string[] = [
  "GET /api/hotel/v0/hotels",
  "GET /api/hotel/v0/hotels/{hotelId}",
  "GET /api/hotel/v0/hotels/{hotelId}/codes",
  "GET /api/hotel/v0/hotels/{hotelId}/codes/{id}",
  "GET /api/hotel/v0/hotels/{hotelId}/rateplans",
  "GET /api/hotel/v0/hotels/{hotelId}/rateplans/$count",
  "PUT /api/hotel/v0/hotels/{hotelId}/rateplans/batch/$rates",
  "GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}",
  "GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates",
  "PATCH /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates",
  "GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/$count",
  "GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}",
  "PATCH /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}",
  "GET /api/hotel/v0/hotels/{hotelId}/room_types",
  "GET /api/hotel/v0/hotels/{hotelId}/room_types/{code}",
  "GET /api/hotel/v0/hotels/{hotelId}/rooms",
  "GET /api/hotel/v0/hotels/{hotelId}/rooms/$count",
  "GET /api/hotel/v0/hotels/{hotelId}/rooms/available",
  "GET /api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}",
  "PATCH /api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}",
  "PUT /api/hotel/v0/hotels/{hotelId}/yieldable_rateplans/{rateplanCode}/$rates",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path and method exactly once", () => {
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(actual).size).toBe(EXPECTED_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getHotels sends App-Id and App-Key headers to the default server", async () => {
    const hotels = [{ hotel_id: 1, code: "BER", name: "Berlin" }];
    const { fetch, calls } = mockFetch(() => json(hotels));
    const client = new OrchidClient({ fetch, appId: "app-id", appKey: "app-key" });
    const result = await client.getHotels();
    expect(result).toEqual(hotels);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.hetras-certification.net/api/hotel/v0/hotels");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("App-Id")).toBe("app-id");
    expect(calls[0]?.headers.get("App-Key")).toBe("app-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getHotel interpolates the hotelId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ hotel_id: 42, name: "Hamburg" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const hotel = await client.getHotel({ hotelId: 42 });
    expect(hotel.hotel_id).toBe(42);
    expect(calls[0]?.url).toBe("https://example.test/api/hotel/v0/hotels/42");
  });

  test("getRateplans forwards array filters comma-joined plus paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ _count: 0, rateplans: [] }));
    const client = new OrchidClient({ fetch });
    const response = await client.getRateplans({
      hotelId: 7,
      sellingStatus: "All",
      commissionable: true,
      marketCodes: ["MKT1", "MKT2"],
      roomTypes: ["DBL"],
      skip: 5,
      top: 10,
      inlinecount: "AllPages",
    });
    expect(response.rateplans).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/hotel/v0/hotels/7/rateplans");
    expect(url.searchParams.get("sellingStatus")).toBe("All");
    expect(url.searchParams.get("commissionable")).toBe("true");
    expect(url.searchParams.get("marketCodes")).toBe("MKT1,MKT2");
    expect(url.searchParams.get("roomTypes")).toBe("DBL");
    expect(url.searchParams.get("skip")).toBe("5");
    expect(url.searchParams.get("top")).toBe("10");
    expect(url.searchParams.get("inlinecount")).toBe("AllPages");
    expect(url.searchParams.has("group")).toBe(false);
  });

  test("getRates sends the required from/to window and expand flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ rates: [] }));
    const client = new OrchidClient({ fetch });
    await client.getRates({
      hotelId: 7,
      rateplanCode: "STDN01",
      from: "2018-01-01T00:00:00Z",
      to: "2018-01-30T00:00:00Z",
      expand: "RoomTypeSupplements",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/hotel/v0/hotels/7/rateplans/STDN01/rates");
    expect(url.searchParams.get("from")).toBe("2018-01-01T00:00:00Z");
    expect(url.searchParams.get("to")).toBe("2018-01-30T00:00:00Z");
    expect(url.searchParams.get("expand")).toBe("RoomTypeSupplements");
  });

  test("patchRoom sends a JSON Patch body with PATCH and JSON content type", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const operations = [
      { op: "replace", path: "/status/condition", value: "CleanNotInspected" },
      { op: "replace", path: "/status/housekeeping_occupancy", value: "Vacant" },
    ];
    await client.patchRoom({ hotelId: 3, roomNumber: "101", body: operations });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(operations);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/hotel/v0/hotels/3/rooms/101");
  });

  test("saveYieldableRates PUTs the price slices", async () => {
    const slices = [{ room_type: "DBL", number_of_persons: 2, rate_value: 120.5, date: "2018-01-01" }];
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.saveYieldableRates({ hotelId: 3, rateplanCode: "YLD01", body: slices });
    expect(result).toEqual({ ok: true });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(slices);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/api/hotel/v0/hotels/3/yieldable_rateplans/YLD01/$rates"
    );
  });

  test("getAvailableRooms forwards the period, adults and room filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ rooms: [] }));
    const client = new OrchidClient({ fetch });
    await client.getAvailableRooms({
      hotelId: 9,
      from: "2018-01-01",
      to: "2018-01-02",
      adults: "2",
      includeOutOfService: true,
      conditions: ["Clean", "Dirty"],
      views: ["SEA"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/hotel/v0/hotels/9/rooms/available");
    expect(url.searchParams.get("from")).toBe("2018-01-01");
    expect(url.searchParams.get("to")).toBe("2018-01-02");
    expect(url.searchParams.get("adults")).toBe("2");
    expect(url.searchParams.get("includeOutOfService")).toBe("true");
    expect(url.searchParams.get("conditions")).toBe("Clean,Dirty");
    expect(url.searchParams.get("views")).toBe("SEA");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ hotel_id: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getHotels()).resolves.toEqual([{ hotel_id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRoomTypes({ hotelId: 1 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getHotels()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getHotels()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getHotels({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/x")).toThrow(
      "URL origin mismatch (SSRF blocked)"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, appId: "bad\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.getHotels()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(toolKeys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(10);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("hotels_get_hotels handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ hotel_id: 1, name: "Berlin" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hotels_get_hotels");
    if (!tool) {
      throw new Error("hotels_get_hotels tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"hotel_id":1,"name":"Berlin"}]');
  });

  test("rateplans_get_rateplans handler validates input and executes", async () => {
    const { fetch, calls } = mockFetch(() => json({ _count: 1, rateplans: [{ code: "STDN01" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("rateplans_get_rateplans", { hotelId: "seven" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("rateplans_get_rateplans", { hotelId: 7, marketCodes: ["MKT1"] });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "null")).toEqual({
      _count: 1,
      rateplans: [{ code: "STDN01" }],
    });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("marketCodes")).toBe("MKT1");
  });

  test("rooms_patch_room handler rejects an empty patch document", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("rooms_patch_room", { hotelId: 1, roomNumber: "101", body: [] });
    expect(result.isError).toBe(true);
  });

  test("HTTP failures are reported as tool errors with the status code", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("hotels_get_hotel", { hotelId: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools lists all operations", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
