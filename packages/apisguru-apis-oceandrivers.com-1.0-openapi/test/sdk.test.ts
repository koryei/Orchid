import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1.0/compareStation/{stationName}/",
      "GET /v1.0/getAemetStation/{stationName}/{period}/",
      "GET /v1.0/getEasyWind/{easywindId}/",
      "GET /v1.0/getEventStations/{eventId}/",
      "GET /v1.0/getForecastPoints/{yatchclubid}/language/{language}",
      "GET /v1.0/getForecastTimeSeries/{latitude}/{longitude}/",
      "GET /v1.0/getForecastTimeSeriesWrf/{latitude}/{longitude}/",
      "GET /v1.0/getSocibWeatherStation/{stationName}/{period}/",
      "GET /v1.0/getWeatherDisplay/{stationName}/",
      "GET /v1.0/getWebCams/",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getWebCams calls the root camera endpoint", async () => {
    const payload = [{ name: "portocolom", url: "https://cams.test/1" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getWebCams();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.oceandrivers.com/v1.0/getWebCams/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("compareStation interpolates and encodes the station path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ station: "cnarenal" }));
    const client = createClient({ fetch });
    await client.compareStation({ stationName: "boya enderrocat" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1.0/compareStation/boya%20enderrocat/");
  });

  test("getAemetStation forwards both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getAemetStation({ stationName: "aeropuertopalma", period: "lastday" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1.0/getAemetStation/aeropuertopalma/lastday/");
  });

  test("getEasywind sends period as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ wind: 12 }));
    const client = new OrchidClient({ fetch });
    await client.getEasywind({ easywindId: "EW013", period: "latesthour" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1.0/getEasyWind/EW013/");
    expect(url.searchParams.get("period")).toBe("latesthour");
  });

  test("getEventStations and getForecastPoints resolve their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.getEventStations({ eventId: "palmavela" });
    await client.getForecastPoints({ yatchclubid: "cnarenal", language: "es" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/v1.0/getEventStations/palmavela/",
      "/v1.0/getForecastPoints/cnarenal/language/es",
    ]);
  });

  test("getForecastTimeSeries forwards optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ series: [] }));
    const client = new OrchidClient({ fetch });
    await client.getForecastTimeSeries({
      latitude: 39.49,
      longitude: 2.74,
      inittime: "2024-01-01T00:00:00.0Z",
      days: 2,
      hours: 6,
      weather: "temperature,rain",
      wave: "height",
      entryid: "abc",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1.0/getForecastTimeSeries/39.49/2.74/");
    expect(url.searchParams.get("inittime")).toBe("2024-01-01T00:00:00.0Z");
    expect(url.searchParams.get("days")).toBe("2");
    expect(url.searchParams.get("hours")).toBe("6");
    expect(url.searchParams.get("weather")).toBe("temperature,rain");
    expect(url.searchParams.get("wave")).toBe("height");
    expect(url.searchParams.get("entryid")).toBe("abc");
    expect(url.searchParams.has("endtime")).toBe(false);
  });

  test("getForecastTimeSeriesWrf and getSocibWeatherStation hit their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: 1 }));
    const client = new OrchidClient({ fetch });
    await client.getForecastTimeSeriesWrf({ latitude: 1, longitude: 2, weather: "wind_u" });
    await client.getSocibWeatherStation({ stationName: "playadepalma", period: "lastdata" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/v1.0/getForecastTimeSeriesWrf/1/2/",
      "/v1.0/getSocibWeatherStation/playadepalma/lastdata/",
    ]);
  });

  test("getWeatherDisplay sends the period query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ display: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.getWeatherDisplay({ stationName: "cncg", period: "dailylog" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1.0/getWeatherDisplay/cncg/");
    expect(url.searchParams.get("period")).toBe("dailylog");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getWebCams()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getWebCams().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "nope" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.compareStation({ stationName: "unknown" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getWebCams()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getWebCams({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1.0/getWebCams/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getWebCams()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects empty path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.compareStation({ stationName: "" })).rejects.toThrow(
      "Path parameter must not be empty"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_web_cams handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ name: "cnarenal" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_web_cams");
    if (!tool) {
      throw new Error("get_web_cams tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"name\":\"cnarenal\"}]");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1.0/getWebCams/");
  });

  test("get_forecast_time_series handler validates input and forwards coordinates", async () => {
    const { fetch, calls } = mockFetch(() => json({ series: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_forecast_time_series", { latitude: 200 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_forecast_time_series", {
      latitude: 39.49,
      longitude: 2.74,
      weather: "temperature",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1.0/getForecastTimeSeries/39.49/2.74/");
    expect(url.searchParams.get("weather")).toBe("temperature");
  });

  test("get_weather_display handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_weather_display", {
      stationName: "cnarenal",
      period: "latestdata",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
