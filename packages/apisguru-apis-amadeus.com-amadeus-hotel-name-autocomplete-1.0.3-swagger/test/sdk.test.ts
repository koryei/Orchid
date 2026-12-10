import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HotelNameAutocompleteClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetHotelsInput,
  MCP_TOOLS,
  createGetHotelsTool,
  findTool,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_HOTELS = {
  data: [
    {
      address: { cityName: "PARIS", countryCode: "FR" },
      geoCode: { latitude: 48.88081, longitude: 2.33541 },
      hotelIds: ["CTPARB08"],
      iataCode: "PAR",
      id: 4630140,
      name: "DE PARIS SAINT GEORGES EX KYRIAD PARIS",
      relevance: 74,
      subType: "HOTEL_LEISURE",
      type: "location",
    },
    {
      address: { cityName: "PARIS", countryCode: "FR", stateCode: "ID" },
      geoCode: { latitude: 48.87877, longitude: 2.34593 },
      hotelIds: ["CTPARATH"],
      iataCode: "PAR",
      id: 4629897,
      name: "DE PARIS OPERA EX DE PARIS MAUBEUGE",
      relevance: 74,
      subType: "HOTEL_GDS",
      type: "location",
    },
  ],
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
  test("SDK_ENDPOINTS covers the OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/reference-data/locations/hotel");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("gethotels");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/reference-data/locations/hotel");
    expect(tool?.operationId).toBe("gethotels");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description.length ?? 0) > 0).toBe(true);
    expect(findTool("get_hotels")?.operationId).toBe("gethotels");
    expect(findTool("missing")).toBeUndefined();
  });

  test("index re-exports the public surface", () => {
    expect(index.SDK_ENDPOINTS.length).toBe(1);
    expect(index.MCP_TOOLS.length).toBe(1);
    expect(typeof index.createClient).toBe("function");
    expect(typeof index.HotelNameAutocompleteClient).toBe("function");
    expect(typeof index.ApiError).toBe("function");
  });
});

describe("HotelNameAutocompleteClient", () => {
  test("getHotels sends keyword, repeated subType and auth headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_HOTELS)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getHotels({
      keyword: "PARI",
      subType: ["HOTEL_LEISURE", "HOTEL_GDS"],
      countryCode: "FR",
      lang: "EN",
      max: 5,
    });

    expect(result.data.length).toBe(2);
    expect(result.data[0]?.hotelIds[0]).toBe("CTPARB08");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/reference-data/locations/hotel");
    expect(url.searchParams.getAll("subType")).toEqual(["HOTEL_LEISURE", "HOTEL_GDS"]);
    expect(url.searchParams.get("keyword")).toBe("PARI");
    expect(url.searchParams.get("countryCode")).toBe("FR");
    expect(url.searchParams.get("lang")).toBe("EN");
    expect(url.searchParams.get("max")).toBe("5");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getHotels omits optional parameters when unset", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_HOTELS)]);
    const client = new HotelNameAutocompleteClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/v1",
    });
    await client.getHotels({ keyword: "LOND", subType: ["HOTEL_LEISURE"] });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/locations/hotel");
    expect(url.searchParams.getAll("subType")).toEqual(["HOTEL_LEISURE"]);
    expect(url.searchParams.has("countryCode")).toBe(false);
    expect(url.searchParams.has("lang")).toBe(false);
    expect(url.searchParams.has("max")).toBe(false);
  });

  test("getHotels rejects invalid parameters before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_HOTELS)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getHotels({ keyword: "PAR", subType: ["HOTEL_LEISURE"] })).rejects.toThrow(
      "keyword must be 4-40 characters"
    );
    await expect(
      client.getHotels({ keyword: "PARI<script>", subType: ["HOTEL_LEISURE"] })
    ).rejects.toThrow("keyword must be 4-40 characters");
    await expect(client.getHotels({ keyword: "PARI", subType: [] })).rejects.toThrow(
      "subType must contain at least one"
    );
    await expect(
      client.getHotels({ keyword: "PARI", subType: ["HOTEL_LEISURE"], countryCode: "FRA" })
    ).rejects.toThrow("countryCode must be a 2 letter");
    await expect(
      client.getHotels({ keyword: "PARI", subType: ["HOTEL_LEISURE"], max: 21 })
    ).rejects.toThrow("max must be an integer between 1 and 20");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, {
        "Retry-After": "0",
      }),
      jsonResponse(SAMPLE_HOTELS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getHotels({ keyword: "PARI", subType: ["HOTEL_LEISURE"] });

    expect(result.data.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_HOTELS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getHotels({ keyword: "PARI", subType: ["HOTEL_GDS"] });

    expect(result.data[1]?.subType).toBe("HOTEL_GDS");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 572, status: 400, title: "INVALID FORMAT" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getHotels({ keyword: "PARI", subType: ["HOTEL_LEISURE"] });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect((apiError.body as { errors: { code: number }[] }).errors[0]?.code).toBe(572);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getHotels({ keyword: "PARI", subType: ["HOTEL_LEISURE"] })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getHotels({ keyword: "PARI", subType: ["HOTEL_LEISURE"] })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_HOTELS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getHotels({ keyword: "PARI", subType: ["HOTEL_LEISURE"] })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_HOTELS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getHotels({ keyword: "PARI", subType: ["HOTEL_LEISURE"] })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_hotels handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_HOTELS)]);
    const tool = createGetHotelsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      keyword: "PARI",
      subType: ["HOTEL_LEISURE"],
      max: 10,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data[1]?.iataCode).toBe("PAR");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("keyword")).toBe("PARI");
    expect(url.searchParams.get("max")).toBe("10");
  });

  test("schema rejects invalid and unknown input", () => {
    expect(GetHotelsInput.safeParse({ keyword: "PAR", subType: ["HOTEL_LEISURE"] }).success).toBe(false);
    expect(GetHotelsInput.safeParse({ keyword: "PARI", subType: [] }).success).toBe(false);
    expect(GetHotelsInput.safeParse({ keyword: "PARI", subType: ["HOTEL_MOTEL"] }).success).toBe(false);
    expect(GetHotelsInput.safeParse({ keyword: "PARI", subType: ["HOTEL_GDS"], max: 0 }).success).toBe(false);
    expect(
      GetHotelsInput.safeParse({ keyword: "PARI", subType: ["HOTEL_GDS"], unexpected: true }).success
    ).toBe(false);
    expect(GetHotelsInput.safeParse({ keyword: "PARI", subType: ["HOTEL_GDS"] }).success).toBe(true);
  });
});
