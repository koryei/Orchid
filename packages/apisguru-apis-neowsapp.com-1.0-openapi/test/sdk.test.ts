import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NeoWsClient,
  SDK_ENDPOINTS,
  createClient,
  type NearEarthObject,
  type NearEarthObjectList,
  type SentryImpactRiskObject,
  type SentryObjectPagingDto,
  type Statistics,
} from "../src/client.js";
import {
  MCP_TOOLS,
  RetrieveByIdInput,
  RetrieveFeedInput,
  createMcpTools,
  createRetrieveByIdTool,
  createRetrieveStatsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const NEO: NearEarthObject = {
  absolute_magnitude_h: 22.1,
  designation: "419880",
  estimated_diameter: {
    kilometers: { estimated_diameter_min: 0.1, estimated_diameter_max: 0.24 },
    meters: { estimated_diameter_min: 113.2, estimated_diameter_max: 253.1 },
    miles: { estimated_diameter_min: 0.07, estimated_diameter_max: 0.157 },
    feet: { estimated_diameter_min: 371.5, estimated_diameter_max: 830.5 },
  },
  is_potentially_hazardous_asteroid: false,
  is_sentry_object: false,
  name: "(2014 HQ124)",
  nasa_jpl_url: "http://ssd.jpl.nasa.gov/sbdb.cgi?sstr=419880",
  neo_reference_id: "3729835",
  close_approach_data: [
    {
      close_approach_date: "2015-04-28",
      close_approach_date_full: "2015-Apr-28 12:00",
      epoch_date_close_approach: 1430222400000,
      miss_distance: { astronomical: "0.03", kilometers: "4500000", lunar: "12.4", miles: "2796170" },
      orbiting_body: "Earth",
      relative_velocity: { kilometers_per_hour: "42800.2", miles_per_hour: "26594.7" },
    },
  ],
  orbital_data: {
    aphelion_distance: "1.7",
    eccentricity: "0.43",
    orbit_class: { orbit_class_type: "APO", orbit_class_description: "Apollo", orbit_class_range: "1.0-1.3" },
    orbit_id: "12",
    semi_major_axis: "1.1",
  },
};

const NEO_LIST: NearEarthObjectList = {
  element_count: 1,
  links: { next: "http://www.neowsapp.com/rest/v1/feed?page=1", self: "http://www.neowsapp.com/rest/v1/feed" },
  near_earth_objects: { "2015-04-28": [NEO] },
};

const SENTRY: SentryImpactRiskObject = {
  sentryId: "42",
  designation: "2014 HQ124",
  fullname: "(2014 HQ124)",
  absolute_magnitude: "22.1",
  impact_probability: "1.1e-6",
  is_active_sentry_object: true,
  torino_scale: "0",
  palermo_scale_ave: "-3.1",
  year_range_min: "2040",
  year_range_max: "2100",
};

const SENTRY_PAGE: SentryObjectPagingDto = {
  links: { next: "http://www.neowsapp.com/rest/v1/neo/sentry?page=1" },
  page: { number: 0, size: 50, total_elements: 1, total_pages: 1 },
  sentry_objects: [SENTRY],
};

const STATS: Statistics = {
  near_earth_object_count: 34678,
  close_approach_count: 123456,
  last_updated: "2024-06-01 12:00:00",
  source: "NASA JPL",
  nasa_jpl_url: { host: "ssd.jpl.nasa.gov", protocol: "https" },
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers ?? {}),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all seven OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /rest/v1/feed",
        "GET /rest/v1/feed/today",
        "GET /rest/v1/neo/browse",
        "GET /rest/v1/neo/sentry",
        "GET /rest/v1/neo/sentry/{asteroid_id}",
        "GET /rest/v1/neo/{asteroid_id}",
        "GET /rest/v1/stats",
      ].sort()
    );
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS exposes a schema and handler for every SDK endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    for (const entry of SDK_ENDPOINTS) {
      expect(toolKeys.has(`${entry.method} ${entry.path}`)).toBe(true);
    }
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
    expect(findTool("retrieve_neo_feed_today")?.path).toBe("/rest/v1/feed/today");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("NeoWsClient HTTP behaviour", () => {
  test("retrieveFeed sends start_date, end_date and detailed query parameters", async () => {
    const mock = makeFetch([jsonResponse(NEO_LIST)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.retrieveFeed({
      startDate: "2015-04-28",
      endDate: "2015-05-01",
      detailed: true,
    });

    expect(result.element_count).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://www.neowsapp.com");
    expect(url.pathname).toBe("/rest/v1/feed");
    expect(url.searchParams.get("start_date")).toBe("2015-04-28");
    expect(url.searchParams.get("end_date")).toBe("2015-05-01");
    expect(url.searchParams.get("detailed")).toBe("true");
  });

  test("retrieveFeed rejects a malformed date before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(NEO_LIST)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.retrieveFeed({ startDate: "28-04-2015" })).rejects.toThrow("yyyy-MM-dd");
    expect(mock.calls.length).toBe(0);
  });

  test("retrieveFeedToday hits /rest/v1/feed/today", async () => {
    const mock = makeFetch([jsonResponse(NEO_LIST)]);
    const client = new NeoWsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.retrieveFeedToday({ detailed: false });

    expect(result.near_earth_objects?.["2015-04-28"]?.[0]?.name).toBe("(2014 HQ124)");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/rest/v1/feed/today");
    expect(url.searchParams.get("detailed")).toBe("false");
  });

  test("browse forwards page and size", async () => {
    const mock = makeFetch([jsonResponse({ ...NEO_LIST, page: { number: 2, size: 5 } })]);
    const client = createClient({ fetch: mock.fetch });
    await client.browse({ page: 2, size: 5 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/rest/v1/neo/browse");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("size")).toBe("5");
  });

  test("retrieveSentryRiskData parses the paging envelope", async () => {
    const mock = makeFetch([jsonResponse(SENTRY_PAGE)]);
    const client = createClient({ fetch: mock.fetch });
    const page = await client.retrieveSentryRiskData({ isActive: true, page: 0, size: 50 });

    expect(page.page?.total_pages).toBe(1);
    expect(page.sentry_objects?.[0]?.sentryId).toBe("42");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/rest/v1/neo/sentry");
    expect(url.searchParams.get("is_active")).toBe("true");
  });

  test("retrieveSentryRiskDataById interpolates and encodes the asteroid id", async () => {
    const mock = makeFetch([jsonResponse(SENTRY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.retrieveSentryRiskDataById("2014 HQ124");

    expect(result.fullname).toBe("(2014 HQ124)");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/rest/v1/neo/sentry/2014%20HQ124");
  });

  test("retrieveById hits /rest/v1/neo/{asteroid_id} and returns orbital data", async () => {
    const mock = makeFetch([jsonResponse(NEO)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.retrieveById("3729835");

    expect(result.orbital_data?.orbit_class?.orbit_class_type).toBe("APO");
    expect(result.close_approach_data?.[0]?.miss_distance?.kilometers).toBe("4500000");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/rest/v1/neo/3729835");
  });

  test("retrieveById blocks path traversal in the asteroid id", async () => {
    const mock = makeFetch([jsonResponse(NEO)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.retrieveById("../../stats")).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("retrieveStats returns the data set totals", async () => {
    const mock = makeFetch([jsonResponse(STATS)]);
    const client = createClient({ fetch: mock.fetch });
    const stats = await client.retrieveStats();

    expect(stats.near_earth_object_count).toBe(34678);
    expect(stats.nasa_jpl_url?.host).toBe("ssd.jpl.nasa.gov");
  });

  test("sends the api key header when configured and rejects CRLF injection", async () => {
    const mock = makeFetch([jsonResponse(STATS)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "key-123" });
    await client.retrieveStats();
    expect(mock.calls[0]?.headers.get("X-Api-Key")).toBe("key-123");

    const evil = makeFetch([jsonResponse(STATS)]);
    const injected = createClient({ fetch: evil.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.retrieveStats()).rejects.toThrow("CRLF");
    expect(evil.calls.length).toBe(0);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(STATS)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const stats = await client.retrieveStats();

    expect(stats.close_approach_count).toBe(123456);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(NEO),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.retrieveById("1");

    expect(result.designation).toBe("419880");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.retrieveById("0")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.retrieveStats()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tool handlers", () => {
  test("retrieve_neo_feed handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(NEO_LIST)]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((entry) => entry.name === "retrieve_neo_feed");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({ startDate: "2015-04-28", detailed: true });
    expect(parsed.success).toBe(true);
    const result = (await tool.handler({ startDate: "2015-04-28", detailed: true })) as NearEarthObjectList;

    expect(result.element_count).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("start_date")).toBe("2015-04-28");
    expect(url.searchParams.get("detailed")).toBe("true");
  });

  test("retrieve_neo_feed handler rejects an invalid date via the Zod schema", async () => {
    const tool = findTool("retrieve_neo_feed");
    expect(tool).toBeDefined();
    if (!tool) return;

    await expect(tool.handler({ startDate: "not-a-date" })).rejects.toThrow();
    expect(RetrieveFeedInput.safeParse({ startDate: "not-a-date" }).success).toBe(false);
  });

  test("retrieve_near_earth_object_by_id handler reaches the path endpoint", async () => {
    const mock = makeFetch([jsonResponse(NEO)]);
    const tool = createRetrieveByIdTool({ fetch: mock.fetch });
    const result = await tool.handler({ asteroidId: "3729835" });

    expect(result.neo_reference_id).toBe("3729835");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/rest/v1/neo/3729835");
  });

  test("retrieve_neo_statistics handler parses the empty input object", async () => {
    const mock = makeFetch([jsonResponse(STATS)]);
    const tool = createRetrieveStatsTool({ fetch: mock.fetch });
    const result = await tool.handler({});

    expect(result.source).toBe("NASA JPL");
    expect(createRetrieveStatsTool().inputSchema.safeParse({ extra: 1 }).success).toBe(false);
  });

  test("strict schemas reject unknown properties and empty asteroid ids", () => {
    expect(RetrieveByIdInput.safeParse({ asteroidId: "1", unexpected: true }).success).toBe(false);
    expect(RetrieveByIdInput.safeParse({ asteroidId: "" }).success).toBe(false);
    expect(RetrieveFeedInput.safeParse({ detailed: true, unknown: "x" }).success).toBe(false);
  });

  test("every MCP tool handler executes against a mocked transport", async () => {
    const mock = makeFetch([
      jsonResponse(NEO_LIST),
      jsonResponse(NEO_LIST),
      jsonResponse(NEO_LIST),
      jsonResponse(SENTRY_PAGE),
      jsonResponse(SENTRY),
      jsonResponse(NEO),
      jsonResponse(STATS),
    ]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const inputs: unknown[] = [{}, {}, {}, {}, { asteroidId: "42" }, { asteroidId: "3729835" }, {}];
    expect(tools.length).toBe(inputs.length);

    for (let i = 0; i < tools.length; i++) {
      const tool = tools[i];
      expect(tool).toBeDefined();
      if (!tool) continue;
      const result = await tool.handler(inputs[i]);
      expect(result).toBeDefined();
    }

    expect(mock.calls.length).toBe(inputs.length);
    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/rest/v1/feed",
      "/rest/v1/feed/today",
      "/rest/v1/neo/browse",
      "/rest/v1/neo/sentry",
      "/rest/v1/neo/sentry/42",
      "/rest/v1/neo/3729835",
      "/rest/v1/stats",
    ]);
    expect(mock.calls.every((call) => call.method === "GET")).toBe(true);
  });
});
