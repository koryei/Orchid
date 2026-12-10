import { describe, expect, test } from "bun:test";
import {
  ApiError,
  Ip2LocationClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { IpLookupInput, MCP_TOOLS, createIpLookupTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  ip: "8.8.8.8",
  country_code: "US",
  country_name: "United States of America",
  region_name: "California",
  city_name: "Mountain View",
  latitude: 37.405992,
  longitude: -122.078515,
  zip_code: "94043",
  time_zone: "-07:00",
  asn: "15169",
  as: "Google LLC",
  isp: "Google LLC",
  domain: "google.com",
  net_speed: "T1",
  idd_code: "1",
  area_code: "650",
  weather_station_code: "USCA0746",
  weather_station_name: "Mountain View",
  mcc: "-",
  mnc: "-",
  mobile_brand: "-",
  elevation: 32,
  usage_type: "DCH",
  address_type: "Anycast",
  continent: {
    name: "North America",
    code: "NA",
    hemisphere: ["north", "west"],
    translation: { lang: null, value: null },
  },
  district: "Santa Clara County",
  country: {
    name: "United States of America",
    alpha3_code: "USA",
    numeric_code: 840,
    demonym: "Americans",
    flag: "https://cdn.ip2location.io/assets/img/flags/us.png",
    capital: "Washington, D.C.",
    total_area: 9826675,
    population: 334805753,
    currency: { code: "USD", name: "US Dollar", symbol: "$" },
    language: { code: "EN", name: "English" },
    tld: "us",
    translation: { lang: null, value: null },
  },
  region: { name: "California", code: "CA", translation: { lang: "", value: "" } },
  city: { name: "Mountain View", translation: { lang: null, value: null } },
  time_zone_info: {
    olson: "America/Los_Angeles",
    current_time: "2024-05-01T10:00:00-07:00",
    gmt_offset: -25200,
    is_dst: true,
    sunrise: "06:12",
    sunset: "19:54",
  },
  geotargeting: { metro: "807" },
  ads_category: "IAB19-6",
  ads_category_name: "Technology",
  is_proxy: false,
  proxy: { last_seen: 12, proxy_type: "", threat: "", provider: "" },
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_ip_lookup")?.path).toBe("/");
  });
});

describe("Ip2LocationClient", () => {
  test("sends key, ip, format and lang query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getIpLookup({
      key: "secret-key",
      ip: "8.8.8.8",
      format: "json",
      lang: "de",
    });

    expect(result.city_name).toBe("Mountain View");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ip2location.io");
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(url.searchParams.get("ip")).toBe("8.8.8.8");
    expect(url.searchParams.get("format")).toBe("json");
    expect(url.searchParams.get("lang")).toBe("de");
  });

  test("parses the full nested geolocation payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new Ip2LocationClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getIpLookup({ key: "k", ip: "8.8.8.8" });

    expect(result.country_code).toBe("US");
    expect(result.country?.currency?.code).toBe("USD");
    expect(result.continent?.hemisphere).toEqual(["north", "west"]);
    expect(result.time_zone_info?.olson).toBe("America/Los_Angeles");
    expect(result.proxy?.last_seen).toBe(12);
    expect(result.is_proxy).toBe(false);
    expect(mock.calls[0]?.url).toStartWith("https://example.test/?");
  });

  test("omits undefined optional parameters from the query string", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getIpLookup({ key: "k", ip: "1.1.1.1" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.has("format")).toBe(false);
    expect(url.searchParams.has("lang")).toBe(false);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { error_code: 429 } }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getIpLookup({ key: "k", ip: "8.8.8.8" });

    expect(result.asn).toBe("15169");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getIpLookup({ key: "k", ip: "8.8.8.8" });

    expect(result.ip).toBe("8.8.8.8");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { error_code: 401 } }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getIpLookup({ key: "bad", ip: "8.8.8.8" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getIpLookup({ key: "k", ip: "8.8.8.8" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing API key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getIpLookup({ key: "", ip: "8.8.8.8" })).rejects.toThrow("key is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a missing IP address before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getIpLookup({ key: "k", ip: "" })).rejects.toThrow("ip is required");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_ip_lookup handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createIpLookupTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ key: "k", ip: "1.1.1.1", lang: "fr" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.isp).toBe("Google LLC");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("ip")).toBe("1.1.1.1");
    expect(url.searchParams.get("lang")).toBe("fr");
  });

  test("get_ip_lookup schema rejects an empty API key", () => {
    const parsed = IpLookupInput.safeParse({ key: "", ip: "8.8.8.8" });
    expect(parsed.success).toBe(false);
  });

  test("get_ip_lookup schema rejects an unsupported language", () => {
    const parsed = IpLookupInput.safeParse({ key: "k", ip: "8.8.8.8", lang: "xx" });
    expect(parsed.success).toBe(false);
  });

  test("get_ip_lookup schema rejects unknown properties", () => {
    const parsed = IpLookupInput.safeParse({ key: "k", ip: "8.8.8.8", unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
