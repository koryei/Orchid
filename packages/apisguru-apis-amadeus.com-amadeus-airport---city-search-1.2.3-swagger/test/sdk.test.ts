import { describe, expect, test } from "bun:test";
import {
  AirportCitySearchClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetLocationInput,
  MCP_TOOLS,
  SearchLocationsInput,
  createGetLocationTool,
  createSearchLocationsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_LOCATION = {
  type: "location",
  subType: "AIRPORT",
  name: "MUNICH INTERNATIONAL",
  iataCode: "MUC",
  id: "AMUC",
  detailedName: "MUNICH/DE:MUNICH INTERNATIONAL",
  timeZoneOffset: "+02:00",
  address: {
    cityCode: "MUC",
    cityName: "MUNICH",
    countryCode: "DE",
    countryName: "GERMANY",
    regionCode: "EUROP",
  },
  analytics: { travelers: { score: 27 } },
  geoCode: { latitude: 48.35378, longitude: 11.78609 },
  self: { href: "https://test.api.amadeus.com/v1/reference-data/locations/AMUC", methods: ["GET"] },
};

const SAMPLE_LIST = {
  data: [SAMPLE_LOCATION, { ...SAMPLE_LOCATION, id: "CMUC", subType: "CITY" }],
  meta: { count: 2, links: { self: "https://test.api.amadeus.com/v1/reference-data/locations?keyword=MUC" } },
};

const SAMPLE_ONE = {
  data: SAMPLE_LOCATION,
  meta: { links: { self: "https://test.api.amadeus.com/v1/reference-data/locations/AMUC" } },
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
  test("SDK_ENDPOINTS covers both OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(["GET /reference-data/locations", "GET /reference-data/locations/{locationId}"]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId).sort()).toEqual([
      "getAirportCity",
      "getAirportCitySearch",
    ]);
  });

  test("MCP_TOOLS covers both OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(2);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(["GET /reference-data/locations", "GET /reference-data/locations/{locationId}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("search_locations")?.operationId).toBe("getAirportCitySearch");
    expect(findTool("get_location")?.operationId).toBe("getAirportCity");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("AirportCitySearchClient", () => {
  test("searchLocations sends every query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.searchLocations({
      subType: ["CITY", "AIRPORT"],
      keyword: "MUC",
      countryCode: "DE",
      pageLimit: 5,
      pageOffset: 10,
      sort: "analytics.travelers.score",
      view: "FULL",
    });

    expect(result.meta?.count).toBe(2);
    expect(result.data[0]?.iataCode).toBe("MUC");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/reference-data/locations");
    expect(url.searchParams.get("subType")).toBe("CITY,AIRPORT");
    expect(url.searchParams.get("keyword")).toBe("MUC");
    expect(url.searchParams.get("countryCode")).toBe("DE");
    expect(url.searchParams.get("page[limit]")).toBe("5");
    expect(url.searchParams.get("page[offset]")).toBe("10");
    expect(url.searchParams.get("sort")).toBe("analytics.travelers.score");
    expect(url.searchParams.get("view")).toBe("FULL");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("searchLocations omits unset optional parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = new AirportCitySearchClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.searchLocations({ subType: ["AIRPORT"], keyword: "CDG" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/locations");
    expect(url.searchParams.get("subType")).toBe("AIRPORT");
    expect(url.searchParams.has("countryCode")).toBe(false);
    expect(url.searchParams.has("page[limit]")).toBe(false);
    expect(url.searchParams.has("view")).toBe(false);
  });

  test("searchLocations validates required parameters and keyword characters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.searchLocations({ subType: [], keyword: "MUC" })).rejects.toThrow("subType is required");
    await expect(client.searchLocations({ subType: ["CITY"], keyword: "" })).rejects.toThrow(
      "keyword is required"
    );
    await expect(client.searchLocations({ subType: ["CITY"], keyword: "MU C" })).rejects.toThrow(
      "keyword contains unsupported characters"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("getLocation encodes the path segment", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ONE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getLocation({ locationId: "CMUC" });

    expect(result.data.id).toBe("AMUC");
    expect(result.meta?.links?.self).toContain("/locations/AMUC");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/locations/CMUC");
    expect(url.search).toBe("");
  });

  test("getLocation rejects empty and traversal identifiers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ONE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getLocation({ locationId: "" })).rejects.toThrow("locationId is required");
    await expect(client.getLocation({ locationId: "../admin" })).rejects.toThrow("Invalid path segment");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_ONE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getLocation({ locationId: "CMUC" });

    expect(result.data.name).toBe("MUNICH INTERNATIONAL");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.searchLocations({ subType: ["CITY"], keyword: "MUC" });

    expect(result.data.length).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ code: 1797, status: 404, title: "NOT FOUND" }] }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getLocation({ locationId: "XXXX" });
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

    await expect(client.searchLocations({ subType: ["CITY"], keyword: "MUC" })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getLocation({ locationId: "CMUC" })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ONE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getLocation({ locationId: "CMUC" })).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ONE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getLocation({ locationId: "CMUC" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("search_locations handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const tool = createSearchLocationsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ subType: ["CITY"], keyword: "MUC", countryCode: "DE" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data.length).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("keyword")).toBe("MUC");
    expect(url.searchParams.get("countryCode")).toBe("DE");
  });

  test("get_location handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ONE)]);
    const tool = createGetLocationTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ locationId: "CMUC" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data.subType).toBe("AIRPORT");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/reference-data/locations/CMUC");
  });

  test("schemas reject invalid and unknown input", () => {
    expect(SearchLocationsInput.safeParse({ subType: [], keyword: "MUC" }).success).toBe(false);
    expect(SearchLocationsInput.safeParse({ subType: ["CITY"], keyword: "MU C" }).success).toBe(false);
    expect(SearchLocationsInput.safeParse({ subType: ["CITY"], keyword: "MUC", view: "PARTIAL" }).success).toBe(
      false
    );
    expect(SearchLocationsInput.safeParse({ subType: ["CITY"], keyword: "MUC", unexpected: true }).success).toBe(
      false
    );
    expect(GetLocationInput.safeParse({ locationId: "" }).success).toBe(false);
    expect(GetLocationInput.safeParse({ locationId: "CMUC", extra: 1 }).success).toBe(false);
  });
});
