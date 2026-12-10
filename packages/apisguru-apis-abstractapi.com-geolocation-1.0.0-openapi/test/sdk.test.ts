import { describe, expect, test } from "bun:test";
import {
  ApiError,
  GeolocationClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createGeolocateIpTool, findTool, GeolocateIpInput } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  ip_address: "195.154.25.40",
  city: "Paris",
  city_geoname_id: 2988507,
  region: "Île-de-France",
  region_iso_code: "IDF",
  region_geoname_id: 3012874,
  postal_code: "75008",
  country: "France",
  country_code: "FR",
  country_geoname_id: 3017382,
  country_is_eu: true,
  continent: "Europe",
  continent_code: "EU",
  continent_geoname_id: 6255148,
  longitude: 2.4075,
  latitude: 48.8323,
  security: { is_vpn: false },
  timezone: {
    name: "Europe/Paris",
    abbreviation: "CEST",
    gmt_offset: 2,
    current_time: "15:42:18",
    is_dst: true,
  },
  flag: {
    emoji: "FR",
    unicode: "U+1F1EB U+1F1F7",
    png: "https://static.abstractapi.com/country-flags/FR_flag.png",
    svg: "https://static.abstractapi.com/country-flags/FR_flag.svg",
  },
  currency: { currency_name: "Euros", currency_code: "EUR" },
  connection: {
    autonomous_system_number: 12876,
    autonomous_system_organization: "Online S.a.s.",
    connection_type: "Corporate",
    isp_name: "Online S.A.S.",
    organization_name: "ONLINE",
  },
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /v1/", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/v1/");
    expect(typeof endpoint?.operationId).toBe("string");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/v1/");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("geolocate_ip")?.path).toBe("/v1/");
  });
});

describe("GeolocationClient", () => {
  test("sends query parameters for api_key, ip_address and fields", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.geolocateIp({
      apiKey: "secret-key",
      ipAddress: "195.154.25.40",
      fields: "country,city,timezone",
    });

    expect(result.city).toBe("Paris");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://ipgeolocation.abstractapi.com");
    expect(url.pathname).toBe("/v1/");
    expect(url.searchParams.get("api_key")).toBe("secret-key");
    expect(url.searchParams.get("ip_address")).toBe("195.154.25.40");
    expect(url.searchParams.get("fields")).toBe("country,city,timezone");
  });

  test("parses the full geolocation payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new GeolocationClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.geolocateIp({ apiKey: "k" });

    expect(result.country_code).toBe("FR");
    expect(result.timezone?.name).toBe("Europe/Paris");
    expect(result.currency?.currency_code).toBe("EUR");
    expect(result.connection?.isp_name).toBe("Online S.A.S.");
    expect(result.security?.is_vpn).toBe(false);
    expect(result.flag?.svg).toContain("FR_flag.svg");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/v1/?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.geolocateIp({ apiKey: "k" });

    expect(result.city).toBe("Paris");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.geolocateIp({ apiKey: "k" });

    expect(result.ip_address).toBe("195.154.25.40");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.geolocateIp({ apiKey: "k" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.geolocateIp({ apiKey: "k" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.geolocateIp({ apiKey: "" })).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("geolocate_ip handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGeolocateIpTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiKey: "k", ipAddress: "8.8.8.8" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.country).toBe("France");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("ip_address")).toBe("8.8.8.8");
  });

  test("geolocate_ip schema rejects an empty api key", () => {
    const parsed = GeolocateIpInput.safeParse({ apiKey: "" });
    expect(parsed.success).toBe(false);
  });

  test("geolocate_ip schema rejects unknown properties", () => {
    const parsed = GeolocateIpInput.safeParse({ apiKey: "k", unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
