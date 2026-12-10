import { describe, expect, test } from "bun:test";
import {
  AirportsClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client.js";
import {
  AirportIataInput,
  MCP_TOOLS,
  NearestAirportsInput,
  createAirportByIataTool,
  createMcpTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

function requestUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function createMockFetch(responses: readonly MockResponse[]): {
  fetch: FetchLike;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: requestUrl(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    const current = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    const payload = current.body === undefined ? "" : JSON.stringify(current.body);
    return new Response(payload, {
      status: current.status ?? 200,
      headers: { "Content-Type": "application/json", ...(current.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl, calls };
}

const AIRPORT = {
  Country: { country_code: "DE", flag_url: "https://flags/DE.svg", name: "Germany" },
  Frequency: [{ desc: "Tower", frequency_mhz: "118.700", frequency_type: "TWR" }],
  Region: { local_code: "BY", name: "Bavaria", region_code: "DE-BY" },
  Runway: [{ closed: false, length_ft: "13123", lighted: true, surface_type: "CON" }],
  airport_name: "Munich International Airport",
  airport_type: "large_airport",
  elevation_ft: "1487",
  gps_code: "EDDM",
  iata_code: "MUC",
  latitude: "48.353802",
  local_code: "MUC",
  location: "Munich, Germany",
  logo_url: "https://logo/eddm.png",
  longitude: "11.7861",
  scheduled_service: true,
  website: "https://www.munich-airport.com",
  wikipedia: "https://en.wikipedia.org/wiki/Munich_Airport",
};

const AIRPORT_RESPONSE = {
  airport_list: [AIRPORT],
  disclaimer: "Data provided by AviationData.Systems",
  message: "OK",
  status_code: "200",
};

const COUNTRY = {
  continent: "EU",
  country_code: "DE",
  flag_url: "https://flags/DE.svg",
  name: "Germany",
};

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      "GET /v1/airport/autocomplete/{airport_name}",
      "GET /v1/airport/iata/{airport_iata}",
      "GET /v1/airport/name/{airport_name}",
      "GET /v1/airport/nearest/{result_count}/{latitude}/{longitude}",
      "GET /v1/country/code/{country_code}",
      "GET /v1/country_list",
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "AutoCompleteAirportName_AirportNameSearch",
      "AirportIATA_AirportIATASearch",
      "AirportDetails_AirportNameSearch",
      "NearestAirports_NearestAirportList",
      "CountryAirportList_CountryAirportList",
      "CountryList_CountryAirportList",
    ]);
  });
});

describe("AirportsClient", () => {
  test("getAirportByIata hits the documented path and returns the payload", async () => {
    const mock = createMockFetch([{ body: AIRPORT_RESPONSE }]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Api-Key": "demo" } });

    const result = await client.getAirportByIata({ airportIata: "muc" });

    expect(result).toEqual(AIRPORT_RESPONSE);
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.url).toBe("https://api.aviationdata.systems/v1/airport/iata/MUC");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.headers.get("X-Api-Key")).toBe("demo");
  });

  test("autocompleteAirportName sends required and optional query parameters", async () => {
    const mock = createMockFetch([
      { body: { airport_list: [{ label: "Munich (MUC)", value: "MUC" }], status_code: "200" } },
    ]);
    const client = new AirportsClient({ fetch: mock.fetch });

    const result = await client.autocompleteAirportName({
      airportName: "Munich",
      airportServiceType: "Scheduled",
      optionalCountryCode: "de",
    });

    expect(result.airport_list?.[0]?.value).toBe("MUC");
    const url = new URL(String(mock.calls[0]?.url));
    expect(url.origin + url.pathname).toBe(
      "https://api.aviationdata.systems/v1/airport/autocomplete/Munich",
    );
    expect(url.searchParams.get("airport_service_type")).toBe("Scheduled");
    expect(url.searchParams.get("optional_country_code")).toBe("DE");
  });

  test("getNearestAirports encodes numeric path parameters in order", async () => {
    const mock = createMockFetch([{ body: AIRPORT_RESPONSE }]);
    const client = createClient({ fetch: mock.fetch });

    await client.getNearestAirports({ resultCount: 5, latitude: 48.35, longitude: 11.78 });

    expect(mock.calls[0]?.url).toBe(
      "https://api.aviationdata.systems/v1/airport/nearest/5/48.35/11.78",
    );
  });

  test("listAirportsByCountry and listCountries use the country paths", async () => {
    const mock = createMockFetch([
      { body: { airport_list: [{ iata_code: "MUC" }], country: COUNTRY, status_code: "200" } },
      { body: { country: [COUNTRY], status_code: "200" } },
    ]);
    const client = createClient({ fetch: mock.fetch });

    const list = await client.listAirportsByCountry({
      countryCode: "de",
      airportServiceType: "All",
    });
    const countries = await client.listCountries();

    expect(list.country?.country_code).toBe("DE");
    expect(countries.country?.[0]?.name).toBe("Germany");
    expect(mock.calls[0]?.url).toBe(
      "https://api.aviationdata.systems/v1/country/code/DE?airport_service_type=All",
    );
    expect(mock.calls[1]?.url).toBe("https://api.aviationdata.systems/v1/country_list");
  });

  test("getAirportByName honours a custom base URL with a trailing slash", async () => {
    const mock = createMockFetch([{ body: AIRPORT_RESPONSE }]);
    const client = new AirportsClient({
      baseUrl: "https://example.test/root/",
      fetch: mock.fetch,
    });

    await client.getAirportByName({ airportName: "Munich" });

    expect(mock.calls[0]?.url).toBe("https://example.test/root/v1/airport/name/Munich");
  });

  test("basic auth credentials become an Authorization header", async () => {
    const mock = createMockFetch([{ body: AIRPORT_RESPONSE }]);
    const client = createClient({
      fetch: mock.fetch,
      basicAuth: { username: "user", password: "pass" },
    });

    await client.listCountries();

    expect(mock.calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });
});

describe("input hardening", () => {
  test("rejects path traversal, control characters and empty segments", async () => {
    const mock = createMockFetch([{ body: AIRPORT_RESPONSE }]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAirportByIata({ airportIata: "../../secrets" })).rejects.toThrow(
      "forbidden characters",
    );
    await expect(client.getAirportByName({ airportName: "Mu\r\nnich" })).rejects.toThrow(
      "forbidden characters",
    );
    await expect(client.getAirportByName({ airportName: "   " })).rejects.toThrow(
      "must not be empty",
    );
    expect(mock.calls).toHaveLength(0);
  });

  test("rejects out-of-range coordinates, counts and service types", async () => {
    const mock = createMockFetch([{ body: AIRPORT_RESPONSE }]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getNearestAirports({ resultCount: 0, latitude: 1, longitude: 1 }),
    ).rejects.toThrow("between 1 and 20");
    await expect(
      client.getNearestAirports({ resultCount: 3, latitude: 91, longitude: 1 }),
    ).rejects.toThrow("latitude");
    await expect(
      client.getNearestAirports({ resultCount: 3, latitude: 1, longitude: Number.NaN }),
    ).rejects.toThrow("longitude");
    await expect(
      client.autocompleteAirportName({
        airportName: "Munich",
        airportServiceType: "Charter" as "All",
      }),
    ).rejects.toThrow("Invalid airport_service_type");
    await expect(
      client.listAirportsByCountry({ countryCode: "DEUTSCHLAND", airportServiceType: "All" }),
    ).rejects.toThrow("ISO 3166-1");
  });

  test("rejects a non-http base URL", async () => {
    const mock = createMockFetch([{ body: AIRPORT_RESPONSE }]);
    const client = new AirportsClient({ baseUrl: "ftp://example.test", fetch: mock.fetch });

    await expect(client.listCountries()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls).toHaveLength(0);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = createMockFetch([{ body: AIRPORT_RESPONSE }]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Api-Key": "a\r\nb" } });

    await expect(client.listCountries()).rejects.toThrow("CRLF");
  });
});

describe("resilience", () => {
  test("retries 503 responses and then succeeds", async () => {
    const mock = createMockFetch([
      { status: 503, body: { error: "unavailable" } },
      { body: AIRPORT_RESPONSE },
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const result = await client.getAirportByIata({ airportIata: "MUC" });

    expect(result.airport_list?.[0]?.iata_code).toBe("MUC");
    expect(mock.calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 before succeeding", async () => {
    const mock = createMockFetch([
      { status: 429, headers: { "Retry-After": "0" }, body: { error: "slow down" } },
      { body: { country: [COUNTRY] } },
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });

    const result = await client.listCountries();

    expect(result.country?.[0]?.country_code).toBe("DE");
    expect(mock.calls).toHaveLength(2);
  });

  test("surfaces non-retryable failures as ApiError with the parsed body", async () => {
    const mock = createMockFetch([{ status: 404, body: { error: "unknown airport" } }]);
    const client = createClient({ fetch: mock.fetch, maxRetries: 1 });

    const failure = client.getAirportByIata({ airportIata: "ZZZ" });

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({
      status: 404,
      body: { error: "unknown airport" },
    });
    expect(mock.calls).toHaveLength(1);
  });

  test("aborts a hanging request after the timeout", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.listCountries()).rejects.toThrow("aborted");
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS exposes 6 tools with strict Zod schemas and executable handlers", () => {
    expect(MCP_TOOLS).toHaveLength(6);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("GET");
      expect(tool.path.startsWith("/v1/")).toBe(true);
    }
    expect(MCP_TOOLS.map((tool) => tool.path)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => endpoint.path),
    );
    expect(MCP_TOOLS[0]?.inputSchema.safeParse({}).success).toBe(false);
    expect(MCP_TOOLS[1]?.inputSchema.safeParse({}).success).toBe(false);
    expect(MCP_TOOLS[3]?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      NearestAirportsInput.safeParse({ resultCount: 2, latitude: 0, longitude: 0 }).success,
    ).toBe(true);
    expect(
      NearestAirportsInput.safeParse({ resultCount: 2, latitude: 0, longitude: 0, extra: 1 })
        .success,
    ).toBe(false);
    expect(AirportIataInput.safeParse({ airportIata: "MU" }).success).toBe(false);
  });

  test("get_airport_by_iata handler calls the SDK and returns the payload", async () => {
    const mock = createMockFetch([{ body: AIRPORT_RESPONSE }]);
    const tool = createAirportByIataTool({ fetch: mock.fetch });

    const result = await tool.handler({ airportIata: "MUC" });

    expect(result.airport_list?.[0]?.airport_name).toBe("Munich International Airport");
    expect(mock.calls[0]?.url).toBe("https://api.aviationdata.systems/v1/airport/iata/MUC");
  });

  test("every tool handler reaches its documented endpoint", async () => {
    const mock = createMockFetch([{ body: { status_code: "200" } }]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const inputs: unknown[] = [
      { airportName: "Munich", airportServiceType: "All" },
      { airportIata: "MUC" },
      { airportName: "Munich" },
      { resultCount: 2, latitude: 48.35, longitude: 11.78 },
      { countryCode: "DE", airportServiceType: "NonScheduled" },
      {},
    ];

    for (let index = 0; index < tools.length; index++) {
      await tools[index]?.handler(inputs[index]);
    }

    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/v1/airport/autocomplete/Munich",
      "/v1/airport/iata/MUC",
      "/v1/airport/name/Munich",
      "/v1/airport/nearest/2/48.35/11.78",
      "/v1/country/code/DE",
      "/v1/country_list",
    ]);
  });

  test("findTool locates tools by name and rejects unknown names", () => {
    expect(findTool("list_countries")?.operationId).toBe("CountryList_CountryAirportList");
    expect(findTool("missing_tool")).toBeUndefined();
    expect(() => AirportIataInput.parse({ airportIata: "MUC", unknown: 1 })).toThrow();
  });
});
