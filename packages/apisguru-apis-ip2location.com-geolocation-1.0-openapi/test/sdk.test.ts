import { describe, expect, test } from "bun:test";
import {
  ApiError,
  Ip2LocationClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  LookupInput,
  MCP_TOOLS,
  createLookupTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  country_code: "US",
  country_name: "United States of America",
  region_name: "California",
  city_name: "Mountain View",
  latitude: "37.405992",
  longitude: "-122.078515",
  zip_code: "94043",
  time_zone: "-07:00",
  isp: "Google LLC",
  domain: "google.com",
  net_speed: "T1",
  idd_code: "1",
  area_code: "650",
  weather_station_code: "USCA0746",
  weather_station_name: "Moffett Field",
  mcc: "-",
  mnc: "-",
  mobile_brand: "-",
  elevation: "32",
  usage_type: "SES",
  address_type: "Anycast",
  category: "IAB19-11",
  category_name: "Data Centers",
  continent: { name: "North America", code: "NA", hemisphere: "Northern", translations: "América del Norte" },
  country: {
    name: "United States of America",
    alpha3_code: "USA",
    numeric_code: "840",
    demonym: "Americans",
    flag: "https://cdn.ip2location.com/assets/img/flags/us.png",
    capital: "Washington, D.C.",
    total_area: "9826675",
    population: "310232863",
    currency: '{"code":"USD","name":"US Dollar","symbol":"$"}',
    language: '{"code":"en","name":"English"}',
    idd_code: "1",
    tld: "us",
    translations: '{"zh-cn":"美国"}',
  },
  region: { name: "California", code: "CA", translations: "Californie" },
  city: { name: "Mountain View", translations: '["Montaña Vista"]' },
  geotargeting: { metro: "807" },
  country_groupings: { acronym: "NATO", name: "North Atlantic Treaty Organization" },
  time_zone_info: {
    olson: "America/Los_Angeles",
    current_time: "2024-05-01T12:00:00-07:00",
    gmt_offset: "-25200",
    is_dst: "1",
    sunrise: "06:12",
    sunset: "19:58",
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
    expect(findTool("ip2location_lookup")?.operationId).toBe("getIpLocation");
  });
});

describe("Ip2LocationClient", () => {
  test("sends every documented query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.lookup({
      key: "secret-key",
      ip: "8.8.8.8",
      package: "WS1",
      addon: ["continent", "country"],
      format: "json",
      lang: "en",
    });

    expect(result.country_code).toBe("US");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ip2location.com");
    expect(url.pathname).toBe("/v2/");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(url.searchParams.get("ip")).toBe("8.8.8.8");
    expect(url.searchParams.get("package")).toBe("WS1");
    expect(url.searchParams.get("addon")).toBe("continent,country");
    expect(url.searchParams.get("format")).toBe("json");
    expect(url.searchParams.get("lang")).toBe("en");
  });

  test("omits optional parameters that were not supplied", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.lookup({ key: "k", ip: "2001:4860:4860::8888" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("ip")).toBe("2001:4860:4860::8888");
    expect(url.searchParams.has("package")).toBe(false);
    expect(url.searchParams.has("addon")).toBe(false);
    expect(url.searchParams.has("lang")).toBe(false);
  });

  test("parses scalar and nested JSON encoded response sections", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new Ip2LocationClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.lookup({ key: "k", ip: "8.8.8.8" });

    expect(result.isp).toBe("Google LLC");
    expect(result.time_zone_info?.olson).toBe("America/Los_Angeles");
    expect(result.continent?.code).toBe("NA");
    expect(result.country?.alpha3_code).toBe("USA");
    expect(result.region?.code).toBe("CA");
    expect(result.city?.name).toBe("Mountain View");
    expect(result.geotargeting?.metro).toBe("807");
    expect(result.country_groupings?.acronym).toBe("NATO");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/?");
  });

  test("retries a 429 response honouring Retry-After", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.lookup({ key: "k", ip: "8.8.8.8" });

    expect(result.city_name).toBe("Mountain View");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "bad gateway" }, 502),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.lookup({ key: "k", ip: "8.8.8.8" });

    expect(result.country_name).toBe("United States of America");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid key" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.lookup({ key: "k", ip: "8.8.8.8" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.lookup({ key: "k", ip: "8.8.8.8" })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout and retries", async () => {
    let attempts = 0;
    const impl = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      attempts += 1;
      if (attempts === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        });
      }
      return jsonResponse(SAMPLE);
    };
    const client = createClient({
      fetch: impl as typeof globalThis.fetch,
      timeoutMs: 5,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const result = await client.lookup({ key: "k", ip: "8.8.8.8" });

    expect(result.country_code).toBe("US");
    expect(attempts).toBe(2);
  });

  test("rejects missing credentials before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.lookup({ key: "", ip: "8.8.8.8" })).rejects.toThrow("key is required");
    await expect(client.lookup({ key: "k", ip: "" })).rejects.toThrow("ip is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "X-Api-Key": "value\r\nInjected: 1" },
    });

    await expect(client.lookup({ key: "k", ip: "8.8.8.8" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("lookup handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createLookupTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ key: "k", ip: "8.8.8.8", addon: ["city"] });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.city_name).toBe("Mountain View");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("ip")).toBe("8.8.8.8");
    expect(url.searchParams.get("addon")).toBe("city");
  });

  test("lookup schema rejects an empty key and a malformed IP", () => {
    expect(LookupInput.safeParse({ key: "", ip: "8.8.8.8" }).success).toBe(false);
    expect(LookupInput.safeParse({ key: "k", ip: "8.8.8.8<script>" }).success).toBe(false);
    expect(LookupInput.safeParse({ key: "k", ip: "8.8.8.8", package: "WS26" }).success).toBe(false);
  });

  test("lookup schema rejects unknown properties", () => {
    expect(LookupInput.safeParse({ key: "k", ip: "8.8.8.8", unexpected: true }).success).toBe(false);
    expect(LookupInput.safeParse({ key: "k", ip: "8.8.8.8", addon: ["continent"] }).success).toBe(true);
  });
});
