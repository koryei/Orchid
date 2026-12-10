import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GeoDbClient,
  SDK_ENDPOINTS,
  createClient,
  type PopulatedPlacesResponse,
} from "../src/client.js";
import { MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const CITIES: PopulatedPlacesResponse = {
  data: [
    {
      id: 2988507,
      wikiDataId: "Q90",
      name: "Paris",
      country: "France",
      countryCode: "FR",
      region: "Ile-de-France",
      regionCode: "IDF",
      latitude: 48.8534,
      longitude: 2.3488,
      type: "CITY",
    },
  ],
  metadata: { currentOffset: 0, totalCount: 1 },
  links: [{ href: "/geo/cities?offset=0&limit=10", rel: "first" }],
  errors: [],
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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS declares 26 unique GET endpoints", () => {
    expect(SDK_ENDPOINTS.length).toBe(26);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(26);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("GET");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(MCP_TOOLS.length);
  });
});

describe("GeoDbClient", () => {
  test("findCities sends query parameters and parses the collection response", async () => {
    const mock = makeFetch([jsonResponse(CITIES)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.findCities({ namePrefix: "Par", limit: 5, offset: 0, countryIds: "FR" });

    expect(result.data?.[0]?.name).toBe("Paris");
    expect(result.metadata?.totalCount).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://wft-geo-db.p.rapidapi.com");
    expect(url.pathname).toBe("/v1/geo/cities");
    expect(url.searchParams.get("namePrefix")).toBe("Par");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("countryIds")).toBe("FR");
  });

  test("getCity substitutes and encodes path parameters", async () => {
    const mock = makeFetch([jsonResponse({ data: { id: 1, name: "Paris", type: "CITY" } })]);
    const client = new GeoDbClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    const result = await client.getCity({ cityId: "Q90", languageCode: "fr" });

    expect(result.data?.name).toBe("Paris");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/geo/cities/Q90");
    expect(url.searchParams.get("languageCode")).toBe("fr");
    expect(url.searchParams.get("cityId")).toBeNull();
  });

  test("getCityDistance forwards required toCityId and distanceUnit", async () => {
    const mock = makeFetch([jsonResponse({ data: 6707.9 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCityDistance({ cityId: "1", toCityId: "2", distanceUnit: "KM" });

    expect(result.data).toBe(6707.9);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/geo/cities/1/distance");
    expect(url.searchParams.get("toCityId")).toBe("2");
    expect(url.searchParams.get("distanceUnit")).toBe("KM");
  });

  test("findCurrencies hits the locale collection endpoint", async () => {
    const mock = makeFetch([jsonResponse({ data: [{ code: "EUR", countryCodes: ["FR"], symbol: "EUR" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.findCurrencies({ countryId: "FR", limit: 3 });

    expect(result.data?.[0]?.code).toBe("EUR");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/locale/currencies");
    expect(url.searchParams.get("countryId")).toBe("FR");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(CITIES)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.findCities();

    expect(result.data?.[0]?.name).toBe("Paris");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([jsonResponse({ error: "unavailable" }, 503), jsonResponse(CITIES)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.findCities();

    expect(result.data?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ code: "ENTITY_NOT_FOUND" }] }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCity({ cityId: "missing" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.findCities()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CITIES)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getCity({ cityId: "" })).rejects.toThrow("Missing path parameter: cityId");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(CITIES)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-rapidapi-key": "abc\r\nInjected: 1" } });

    await expect(client.findCities()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("find_cities handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(CITIES)]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((t) => t.name === "find_cities");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({ namePrefix: "Par", limit: 2 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as PopulatedPlacesResponse;
    expect(result.data?.[0]?.countryCode).toBe("FR");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/geo/cities");
    expect(url.searchParams.get("namePrefix")).toBe("Par");
  });

  test("get_time_zone handler requires zoneId and reaches the right path", async () => {
    const mock = makeFetch([jsonResponse({ id: "Europe__Paris", name: "Central European Time", rawUtcOffsetHours: 2 })]);
    const tool = findTool("get_time_zone");
    expect(tool).toBeDefined();
    if (!tool) return;

    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    const parsed = tool.inputSchema.safeParse({ zoneId: "Europe__Paris" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const bound = createMcpTools({ fetch: mock.fetch }).find((t) => t.name === "get_time_zone");
    expect(bound).toBeDefined();
    if (!bound) return;
    await bound.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/locale/timezones/Europe__Paris");
  });

  test("schemas are strict and reject unknown properties", () => {
    const tool = findTool("find_countries");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ limit: -1 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ distanceUnit: "MILES" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ limit: 10, asciiMode: true }).success).toBe(true);
  });
});
