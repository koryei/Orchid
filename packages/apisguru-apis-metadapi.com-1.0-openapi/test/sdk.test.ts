import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, ZipCodeClient, createClient } from "../src/client.js";
import {
  GetDistanceInput,
  GetRadiusInput,
  ListZipCodesInput,
  MCP_TOOLS,
  createGetDistanceTool,
  createGetRadiusTool,
  createGetZipCodeTool,
  createListZipCodesTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const DISTANCE_SAMPLE = {
  links: { self: "https://global.metadapi.com/zipc/v1/distance?zipcode1=33009&zipcode2=33967" },
  data: { zipCode1: "33009", zipCode2: "33967", distanceKm: 174.65, distanceMi: 108.52 },
};

const ZIPCODE_SAMPLE = {
  zipCode: "90210",
  uspsMainCityKey: "Z20259",
  uspsMainCityName: "BEVERLY HILLS",
  titleCaseCityName: "Beverly Hills",
  zipClassificationCode: null,
  zipClassificationDesc: "Non-Unique Zip",
  uspsFacilityCode: "P",
  uspsFacilityName: "Post Office",
  uspsCityMailingInd: true,
  uspsDeliveryCode: "Y",
  uspsDeliveryDesc: "Office Has City-Delivery Carrier Routes",
  uspsCarrierRouteSortCode: "B",
  uspsCarrierRouteRateSortDesc: "Carrier Route. Sortation/Rates. Apply-Merging Not Permitted",
  uniqueZipNameInd: false,
  uspsFinanceNumber: "050666",
  stateCode: "CA",
  stateName: "California",
  stateFipsCode: "06",
  stateAbbr: "Calif.",
  countyFipsCode: "037",
  uspsCountyName: "LOS ANGELES",
  titleCaseCountyName: "Los Angeles",
  landAreaMi2: 10.125,
  waterAreaMi2: 0.059,
  landAreaKm2: 26.22277,
  waterAreaKm2: 0.153478,
  divisionCode: "9",
  divisionName: "Pacific Division",
  regionCode: "4",
  regionName: "West Region",
  msaCode: "31080",
  msaName: "Los Angeles-Long Beach-Anaheim, CA Metro Area",
  latitude: 34.100517,
  longitude: -118.41463,
  cityAliases: [
    {
      titleCaseCityName: "Beverly Hills",
      uspsCityAbbr: null,
      uspsCityKey: "Z20259",
      uspsCityMailingInd: true,
      uspsCityName: "BEVERLY HILLS",
      uspsMainCityInd: true,
    },
  ],
  zipCodeStatistics: [{ year: 2010, totalPopulation: 21741, malePopulation: 10292, femalePopulation: 11449 }],
};

const LIST_SAMPLE = {
  links: { self: "https://global.metadapi.com/zipc/v1/zipcodes?Offset=0&Limit=1", next: "?Offset=1&Limit=1" },
  meta: { count: 24, limit: 1, offset: 0 },
  data: [ZIPCODE_SAMPLE],
};

const MSA_LIST_SAMPLE = {
  links: { self: "https://global.metadapi.com/zipc/v1/msagroups?Offset=0&Limit=1" },
  meta: { count: 611, limit: 1, offset: 0 },
  data: [
    {
      msaCode: "12180",
      msaName: "Auburn, NY Micro Area",
      states: [
        {
          stateCode: "NY",
          stateFipsCode: "36",
          stateName: "New York",
          counties: [{ countyFipsCode: "011", titleCaseCountyName: "Cayuga", uspsCountyName: "CAYUGA" }],
        },
      ],
    },
  ],
};

const MSA_DETAIL_SAMPLE = {
  links: { self: "https://global.metadapi.com/zipc/v1/msagroups/11580" },
  meta: { count: 1 },
  data: {
    msaCode: "11580",
    msaName: "Arcadia, FL Micro Area",
    states: [{ stateCode: "FL", stateFipsCode: "12", stateName: "Florida" }],
  },
};

const RADIUS_SAMPLE = {
  links: { self: "https://global.metadapi.com/zipc/v1/radius?zipcode=90210&radius=2&uom=mi" },
  meta: { count: 2 },
  data: [
    {
      zipCode: "90210",
      latitude: 34.100517,
      longitude: -118.41463,
      zipCodeUrl: "https://global.metadapi.com/zipc/v1/zipcodes/90210",
      distanceKm: 0,
      distanceMi: 0,
    },
    {
      zipCode: "90069",
      latitude: 34.09383,
      longitude: -118.3817,
      zipCodeUrl: "https://global.metadapi.com/zipc/v1/zipcodes/90069",
      distanceKm: 3.1281612,
      distanceMi: 1.9437492,
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 7 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /zipc/v1");
    expect(keys).toContain("GET /zipc/v1/distance");
    expect(keys).toContain("GET /zipc/v1/msagroups");
    expect(keys).toContain("GET /zipc/v1/msagroups/{msaCode}");
    expect(keys).toContain("GET /zipc/v1/radius");
    expect(keys).toContain("GET /zipc/v1/zipcodes");
    expect(keys).toContain("GET /zipc/v1/zipcodes/{zipcode}");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe("GET");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers the same 7 operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(7);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const entry of SDK_ENDPOINTS) {
      expect(keys).toContain(`${entry.method} ${entry.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("get_zip_code")?.path).toBe("/zipc/v1/zipcodes/{zipcode}");
  });
});

describe("ZipCodeClient", () => {
  test("validateLicenseKey calls GET /zipc/v1 and sends the subscription header", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch, subscriptionKey: "sub-key" });
    await client.validateLicenseKey();

    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://global.metadapi.com");
    expect(url.pathname).toBe("/zipc/v1");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
  });

  test("getDistance sends zipCode1 and zipCode2 query parameters", async () => {
    const mock = makeFetch([jsonResponse(DISTANCE_SAMPLE)]);
    const client = new ZipCodeClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getDistance({ zipCode1: "33009", zipCode2: "33967" });

    expect(result.data.distanceMi).toBe(108.52);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/zipc/v1/distance");
    expect(url.searchParams.get("zipCode1")).toBe("33009");
    expect(url.searchParams.get("zipCode2")).toBe("33967");
  });

  test("listMsaGroups sends limit, offset and optional stateCode", async () => {
    const mock = makeFetch([jsonResponse(MSA_LIST_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listMsaGroups({ limit: 1, offset: 0, stateCode: "NY" });

    expect(result.meta.count).toBe(611);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/zipc/v1/msagroups");
    expect(url.searchParams.get("limit")).toBe("1");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("stateCode")).toBe("NY");
  });

  test("getMsaGroup interpolates the msaCode path parameter", async () => {
    const mock = makeFetch([jsonResponse(MSA_DETAIL_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getMsaGroup("11580");

    expect(result.data.msaName).toBe("Arcadia, FL Micro Area");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/zipc/v1/msagroups/11580");
  });

  test("getRadius sends zipCode, radius and uom", async () => {
    const mock = makeFetch([jsonResponse(RADIUS_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRadius({ zipCode: "90210", radius: 2, uom: "mi" });

    expect(result.data.length).toBe(2);
    expect(result.data[1]?.zipCode).toBe("90069");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/zipc/v1/radius");
    expect(url.searchParams.get("zipCode")).toBe("90210");
    expect(url.searchParams.get("radius")).toBe("2");
    expect(url.searchParams.get("uom")).toBe("mi");
  });

  test("listZipCodes forwards filters and omits undefined ones", async () => {
    const mock = makeFetch([jsonResponse(LIST_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listZipCodes({ stateCode: "CA", limit: 1, uniqueZipNameInd: false });

    expect(result.data[0]?.zipCode).toBe("90210");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/zipc/v1/zipcodes");
    expect(url.searchParams.get("stateCode")).toBe("CA");
    expect(url.searchParams.get("limit")).toBe("1");
    expect(url.searchParams.get("uniqueZipNameInd")).toBe("false");
    expect(url.searchParams.has("offset")).toBe(false);
    expect(url.searchParams.has("msaCode")).toBe(false);
  });

  test("getZipCode returns a single zip code payload", async () => {
    const mock = makeFetch([
      jsonResponse({ links: { self: "https://global.metadapi.com/zipc/v1/zipcodes/90210" }, data: ZIPCODE_SAMPLE }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getZipCode("90210");

    expect(result.data.cityAliases[0]?.uspsMainCityInd).toBe(true);
    expect(result.data.zipCodeStatistics?.[0]?.year).toBe(2010);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/zipc/v1/zipcodes/90210");
  });

  test("getZipCode rejects an empty path parameter without a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getZipCode("")).rejects.toThrow("Path parameter is required");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(DISTANCE_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getDistance({ zipCode1: "33009", zipCode2: "33967" });

    expect(result.data.distanceKm).toBe(174.65);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(RADIUS_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getRadius({ zipCode: "90210", radius: 2, uom: "mi" });

    expect(result.meta.count).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "Access denied due to invalid subscription key.", statusCode: 401 }, 401),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listMsaGroups({ limit: 1, offset: 0 })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getZipCode("90210")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tool handlers", () => {
  test("get_distance handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(DISTANCE_SAMPLE)]);
    const tool = createGetDistanceTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ zipCode1: "33009", zipCode2: "33967" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data.zipCode1).toBe("33009");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("zipCode2")).toBe("33967");
  });

  test("get_distance schema rejects a missing zip code", () => {
    expect(GetDistanceInput.safeParse({ zipCode1: "33009" }).success).toBe(false);
  });

  test("get_radius schema enforces the uom enum and unknown keys", () => {
    expect(GetRadiusInput.safeParse({ zipCode: "90210", radius: 2, uom: "mi" }).success).toBe(true);
    expect(GetRadiusInput.safeParse({ zipCode: "90210", radius: 2, uom: "ft" }).success).toBe(false);
    expect(GetRadiusInput.safeParse({ zipCode: "90210", radius: 2, uom: "mi", extra: 1 }).success).toBe(false);
  });

  test("get_radius handler returns the radius payload", async () => {
    const mock = makeFetch([jsonResponse(RADIUS_SAMPLE)]);
    const tool = createGetRadiusTool({ fetch: mock.fetch });
    const result = await tool.handler({ zipCode: "90210", radius: 2, uom: "mi" });

    expect(result.meta.count).toBe(2);
    expect(mock.calls.length).toBe(1);
  });

  test("list_zip_codes handler forwards filters and applies the subscription key", async () => {
    const mock = makeFetch([jsonResponse(LIST_SAMPLE)]);
    const tool = createListZipCodesTool({ fetch: mock.fetch });
    const parsed = ListZipCodesInput.safeParse({ subscriptionKey: "abc", stateCode: "CA", limit: 1 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.meta.limit).toBe(1);
    const call = mock.calls[0];
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("abc");
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("stateCode")).toBe("CA");
  });

  test("get_zip_code handler returns zip code details", async () => {
    const mock = makeFetch([
      jsonResponse({ links: { self: "https://global.metadapi.com/zipc/v1/zipcodes/90210" }, data: ZIPCODE_SAMPLE }),
    ]);
    const tool = createGetZipCodeTool({ fetch: mock.fetch });
    const result = await tool.handler({ zipcode: "90210" });

    expect(result.data.stateCode).toBe("CA");
    expect(result.data.titleCaseCountyName).toBe("Los Angeles");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/zipc/v1/zipcodes/90210");
  });
});
