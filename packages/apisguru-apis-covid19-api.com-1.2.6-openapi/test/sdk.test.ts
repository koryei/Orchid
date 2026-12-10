import { describe, expect, test } from "bun:test";
import { ApiError, Covid19Client, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createDailyReportTotalsTool, createLatestCountryByNameTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const COUNTRY_SAMPLE = [
  {
    country: "Italy",
    confirmed: 100,
    deaths: 4,
    recovered: 20,
    critical: 2,
    latitude: 41.9,
    longitude: 12.5,
    lastChange: "2020-05-01T10:00:00Z",
    lastUpdate: "2020-05-01T10:00:00Z",
  },
];

const HELP_SAMPLE = [{ name: "Italy", "alpha-2-code": "IT", "alpha-3-code": "ITA", latitude: 41.9, longitude: 12.5 }];

const REPORT_SAMPLE = [
  {
    country: "Italy",
    date: "2020-05-01",
    latitude: 41.9,
    longitude: 12.5,
    province: [{ active: 10, confirmed: 100, deaths: 4, recovered: 20 }],
  },
];

const TOTALS_SAMPLE = [{ date: "2020-05-01", active: 10, confirmed: 100, deaths: 4, recovered: 20, critical: 2 }];

const WORLD_SAMPLE = [
  {
    confirmed: 100,
    deaths: 4,
    recovered: 20,
    critical: 2,
    lastChange: "2020-05-01T10:00:00Z",
    lastUpdate: "2020-05-01T10:00:00Z",
  },
];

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

function single(body: unknown): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  return makeFetch([jsonResponse(body)]);
}

function pathOf(call: RecordedCall | undefined): string {
  return new URL(call?.url ?? "").pathname;
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all nine OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(9);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /country",
        "GET /country/all",
        "GET /country/code",
        "GET /help/countries",
        "GET /report/country/all",
        "GET /report/country/code",
        "GET /report/country/name",
        "GET /report/totals",
        "GET /totals",
      ].sort()
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers every SDK endpoint with schema and handler", () => {
    const toolCount: number = MCP_TOOLS.length;
    expect(toolCount).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("latest_totals")?.path).toBe("/totals");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("Covid19Client", () => {
  test("getLatestCountryDataByName sends name and format query parameters", async () => {
    const mock = single(COUNTRY_SAMPLE);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getLatestCountryDataByName({ name: "Italy", format: "json" });

    expect(result[0]?.country).toBe("Italy");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://covid19-api.com");
    expect(url.pathname).toBe("/country");
    expect(url.searchParams.get("name")).toBe("Italy");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("getLatestAllCountries calls GET /country/all", async () => {
    const mock = single(COUNTRY_SAMPLE);
    const client = new Covid19Client({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.getLatestAllCountries();

    expect(pathOf(mock.calls[0])).toBe("/country/all");
    expect(new URL(mock.calls[0]?.url ?? "").origin).toBe("https://example.test");
  });

  test("getLatestCountryDataByCode calls GET /country/code with the code", async () => {
    const mock = single(COUNTRY_SAMPLE);
    const client = createClient({ fetch: mock.fetch });
    await client.getLatestCountryDataByCode({ code: "IT" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/country/code");
    expect(url.searchParams.get("code")).toBe("IT");
  });

  test("getListOfCountries calls GET /help/countries", async () => {
    const mock = single(HELP_SAMPLE);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getListOfCountries();

    expect(result[0]?.["alpha-3-code"]).toBe("ITA");
    expect(pathOf(mock.calls[0])).toBe("/help/countries");
  });

  test("getDailyReportAllCountries sends date and date-format", async () => {
    const mock = single(REPORT_SAMPLE);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getDailyReportAllCountries({ date: "01-05-2020", dateFormat: "DD-MM-YYYY" });

    expect(result[0]?.province?.[0]?.confirmed).toBe(100);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/report/country/all");
    expect(url.searchParams.get("date")).toBe("01-05-2020");
    expect(url.searchParams.get("date-format")).toBe("DD-MM-YYYY");
  });

  test("getDailyReportByCountryCode calls GET /report/country/code", async () => {
    const mock = single(REPORT_SAMPLE);
    const client = createClient({ fetch: mock.fetch });
    await client.getDailyReportByCountryCode({ code: "ITA", date: "2020-05-01" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/report/country/code");
    expect(url.searchParams.get("code")).toBe("ITA");
    expect(url.searchParams.get("date")).toBe("2020-05-01");
  });

  test("getDailyReportByCountryName calls GET /report/country/name", async () => {
    const mock = single(REPORT_SAMPLE);
    const client = createClient({ fetch: mock.fetch });
    await client.getDailyReportByCountryName({ name: "Italy", date: "2020-05-01", format: "json" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/report/country/name");
    expect(url.searchParams.get("name")).toBe("Italy");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("getDailyReportTotals omits an undefined date", async () => {
    const mock = single(TOTALS_SAMPLE);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getDailyReportTotals();

    expect(result[0]?.active).toBe(10);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/report/totals");
    expect(url.searchParams.has("date")).toBe(false);
  });

  test("getLatestTotals calls GET /totals", async () => {
    const mock = single(WORLD_SAMPLE);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getLatestTotals();

    expect(result[0]?.critical).toBe(2);
    expect(pathOf(mock.calls[0])).toBe("/totals");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(COUNTRY_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getLatestAllCountries();

    expect(result[0]?.country).toBe("Italy");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(WORLD_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getLatestTotals();

    expect(result[0]?.confirmed).toBe(100);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getLatestTotals()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getLatestAllCountries()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a CRLF header injection attempt", async () => {
    const mock = single(COUNTRY_SAMPLE);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getLatestAllCountries()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("latest_country_data_by_name validates input and calls GET /country", async () => {
    const mock = single(COUNTRY_SAMPLE);
    const tool = createLatestCountryByNameTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ name: "Italy" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result[0]?.country).toBe("Italy");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/country");
    expect(url.searchParams.get("name")).toBe("Italy");
  });

  test("daily_report_totals validates input and calls GET /report/totals", async () => {
    const mock = single(TOTALS_SAMPLE);
    const tool = createDailyReportTotalsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ date: "2020-05-01", dateFormat: "YYYY-MM-DD", format: "json" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result[0]?.confirmed).toBe(100);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/report/totals");
    expect(url.searchParams.get("date")).toBe("2020-05-01");
    expect(url.searchParams.get("date-format")).toBe("YYYY-MM-DD");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("every tool schema rejects unknown properties", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("country name schema rejects an empty string", () => {
    const tool = findTool("latest_country_data_by_name");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({ name: "" }).success).toBe(false);
  });

  test("format schema rejects an unsupported encoding", () => {
    const tool = findTool("latest_totals");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({ format: "yaml" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ format: "xml" }).success).toBe(true);
  });
});
