import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, WeatherClient, createClient } from "../src/client.js";
import {
  ForecastInput,
  HistoryInput,
  MCP_TOOLS,
  TimelineInput,
  createHistoryTool,
  createForecastTool,
  createTimelineDateTool,
  createTimelineRangeTool,
  createTimelineTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const TIMELINE_SAMPLE = {
  queryCost: 1,
  latitude: 51.5064,
  longitude: -0.1272,
  resolvedAddress: "London, England, United Kingdom",
  address: "London,UK",
  timezone: "Europe/London",
  tzoffset: 1,
  description: "Similar temperatures continuing with a chance of rain.",
  days: [
    {
      datetime: "2024-05-01",
      temp: 14.5,
      tempmax: 18.2,
      tempmin: 10.1,
      conditions: "Partially cloudy",
      description: "Partly cloudy throughout the day.",
      icon: "partly-cloudy-day",
      sunrise: "05:31:22",
      sunset: "20:21:09",
      hours: [{ datetime: "13:00:00", temp: 16.4, humidity: 62.3, windspeed: 11.2 }],
    },
  ],
  alerts: [{ event: "Wind Advisory", severity: "moderate", headline: "Strong gusts expected" }],
  currentConditions: { datetime: "13:45:00", temp: 16.1, conditions: "Partially cloudy" },
  stations: {
    EGLL: { id: "EGLL", name: "London Heathrow", latitude: 51.47, longitude: -0.46, distance: 22.4 },
  },
};

const DATA_SAMPLE = {
  columns: { temp: "Temperature", humidity: "Relative Humidity" },
  remainingCost: 997,
  queryCost: 3,
  messages: [],
  location: { stationContributions: 4 },
  data: [{ datetimeStr: "2024-05-01T00:00:00", temp: 12.1, humidity: 71.2 }],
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
  test("SDK_ENDPOINTS and MCP_TOOLS cover all five OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(5);
    expect(MCP_TOOLS.length).toBe(5);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("GET");
      expect(typeof endpoint.operationId).toBe("string");
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(SDK_ENDPOINTS.map((entry) => entry.path)).toContain(
      "/VisualCrossingWebServices/rest/services/timeline/{location}/{startdate}/{enddate}"
    );
    expect(findTool("get_weather_history")?.path).toBe(
      "/VisualCrossingWebServices/rest/services/weatherdata/history"
    );
  });
});

describe("WeatherClient", () => {
  test("builds the timeline path and forwards query parameters", async () => {
    const mock = makeFetch([jsonResponse(TIMELINE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getTimeline({
      location: "London,UK",
      unitGroup: "us",
      include: "days,hours",
      lang: "en",
      contentType: "json",
      key: "secret-key",
    });

    expect(result.resolvedAddress).toBe("London, England, United Kingdom");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://weather.visualcrossing.com");
    expect(url.pathname).toBe("/VisualCrossingWebServices/rest/services/timeline/London%2CUK");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(url.searchParams.get("unitGroup")).toBe("us");
    expect(url.searchParams.get("include")).toBe("days,hours");
    expect(url.searchParams.get("lang")).toBe("en");
    expect(url.searchParams.get("contentType")).toBe("json");
  });

  test("parses the full timeline payload including days, alerts and stations", async () => {
    const mock = makeFetch([jsonResponse(TIMELINE_SAMPLE)]);
    const client = new WeatherClient({ fetch: mock.fetch, baseUrl: "https://example.test", apiKey: "k" });
    const result = await client.getTimeline({ location: "51.5,-0.12" });

    expect(result.timezone).toBe("Europe/London");
    expect(result.days?.[0]?.temp).toBe(14.5);
    expect(result.days?.[0]?.hours?.[0]?.windspeed).toBe(11.2);
    expect(result.alerts?.[0]?.event).toBe("Wind Advisory");
    expect(result.currentConditions?.temp).toBe(16.1);
    expect(result.stations?.["EGLL"]?.distance).toBe(22.4);
    expect(mock.calls[0]?.url).toStartWith("https://example.test/VisualCrossingWebServices/rest/services/timeline/");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("key")).toBe("k");
  });

  test("requests a single date and a date range on the timeline service", async () => {
    const mock = makeFetch([jsonResponse(TIMELINE_SAMPLE), jsonResponse(TIMELINE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });

    await client.getTimelineForDate({ location: "Paris,FR", startdate: "2022-02-01" });
    await client.getTimelineForRange({ location: "Paris,FR", startdate: "2022-02-01", enddate: "2022-03-01" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/VisualCrossingWebServices/rest/services/timeline/Paris%2CFR/2022-02-01"
    );
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/VisualCrossingWebServices/rest/services/timeline/Paris%2CFR/2022-02-01/2022-03-01"
    );
  });

  test("serializes forecast and history query parameters", async () => {
    const mock = makeFetch([jsonResponse(DATA_SAMPLE), jsonResponse(DATA_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    const forecast = await client.getForecast({
      key: "k",
      locations: "Sterling, VA, US",
      aggregateHours: "24",
      contentType: "json",
      unitGroup: "us",
      shortColumnNames: false,
      allowAsynch: false,
      sendAsDatasource: false,
    });
    const history = await client.getHistory({
      key: "k",
      locations: "Sterling, VA, US",
      startDateTime: "2020-01-28T00:00:00",
      endDateTime: "2020-02-04T00:00:00",
      aggregateHours: "24",
      maxDistance: "-1",
      maxStations: "-1",
      includeNormals: false,
      allowAsynch: false,
      collectStationContributions: false,
      shortColumnNames: false,
      contentType: "json",
      unitGroup: "us",
    });

    expect(forecast.queryCost).toBe(3);
    expect(history.data?.[0]?.temp).toBe(12.1);
    const forecastUrl = new URL(mock.calls[0]?.url ?? "");
    expect(forecastUrl.pathname).toBe("/VisualCrossingWebServices/rest/services/weatherdata/forecast");
    expect(forecastUrl.searchParams.get("locations")).toBe("Sterling, VA, US");
    expect(forecastUrl.searchParams.get("aggregateHours")).toBe("24");
    expect(forecastUrl.searchParams.get("shortColumnNames")).toBe("false");
    const historyUrl = new URL(mock.calls[1]?.url ?? "");
    expect(historyUrl.pathname).toBe("/VisualCrossingWebServices/rest/services/weatherdata/history");
    expect(historyUrl.searchParams.get("startDateTime")).toBe("2020-01-28T00:00:00");
    expect(historyUrl.searchParams.get("maxStations")).toBe("-1");
    expect(historyUrl.searchParams.get("includeNormals")).toBe("false");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(TIMELINE_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getTimeline({ location: "London,UK", key: "k" });

    expect(result.address).toBe("London,UK");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(TIMELINE_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getTimeline({ location: "London,UK", key: "k" });

    expect(result.tzoffset).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid key" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getTimeline({ location: "London,UK", key: "bad" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getTimeline({ location: "London,UK", key: "k" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing key and an unsafe path segment before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(TIMELINE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getTimeline({ location: "London,UK" })).rejects.toThrow("key is required");
    await expect(client.getTimeline({ location: "../admin", key: "k" })).rejects.toThrow("Invalid path segment");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks a non-http base URL", async () => {
    const mock = makeFetch([jsonResponse(TIMELINE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd", apiKey: "k" });

    await expect(client.getTimeline({ location: "London,UK" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_timeline_weather validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(TIMELINE_SAMPLE)]);
    const tool = createTimelineTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({ location: "London,UK", include: "days" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.latitude).toBe(51.5064);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("include")).toBe("days");
  });

  test("date and range timeline tools hit the expected paths", async () => {
    const mock = makeFetch([jsonResponse(TIMELINE_SAMPLE), jsonResponse(TIMELINE_SAMPLE)]);
    const dateTool = createTimelineDateTool({ fetch: mock.fetch, apiKey: "k" });
    const rangeTool = createTimelineRangeTool({ fetch: mock.fetch, apiKey: "k" });

    await dateTool.handler({ location: "Berlin,DE", startdate: "2023-01-05" });
    await rangeTool.handler({ location: "Berlin,DE", startdate: "2023-01-05", enddate: "2023-01-09" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/VisualCrossingWebServices/rest/services/timeline/Berlin%2CDE/2023-01-05"
    );
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/VisualCrossingWebServices/rest/services/timeline/Berlin%2CDE/2023-01-05/2023-01-09"
    );
  });

  test("forecast and history tools forward typed parameters", async () => {
    const mock = makeFetch([jsonResponse(DATA_SAMPLE), jsonResponse(DATA_SAMPLE)]);
    const forecastTool = createForecastTool({ fetch: mock.fetch, apiKey: "k" });
    const historyTool = createHistoryTool({ fetch: mock.fetch, apiKey: "k" });

    const forecast = await forecastTool.handler({ locations: "Sterling, VA, US", aggregateHours: "12" });
    const history = await historyTool.handler({ locations: "Sterling, VA, US", maxStations: "10" });

    expect(forecast.remainingCost).toBe(997);
    expect(history.queryCost).toBe(3);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("aggregateHours")).toBe("12");
    expect(new URL(mock.calls[1]?.url ?? "").searchParams.get("maxStations")).toBe("10");
  });

  test("input schemas reject empty required fields and unknown properties", () => {
    expect(TimelineInput.safeParse({ location: "" }).success).toBe(false);
    expect(TimelineInput.safeParse({ location: "London,UK", unexpected: true }).success).toBe(false);
    expect(ForecastInput.safeParse({ aggregateHours: 24 }).success).toBe(false);
    expect(HistoryInput.safeParse({ includeNormals: "yes" }).success).toBe(false);
    expect(TimelineInput.safeParse({ location: "London,UK" }).success).toBe(true);
  });
});
