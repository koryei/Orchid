import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, WeatherClient, createClient } from "../src/client.js";
import { GetWeatherInput, MCP_TOOLS, createGetWeatherTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  City: "San Francisco",
  State: "CA",
  Code: "200",
  Credits: "4821",
  Weather: "Partly cloudy",
  TempF: "64",
  TempC: "18",
  WindMPH: "9",
  WindDir: "W",
  RelativeHumidity: "72",
  VisibilityMiles: "10",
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /getweather", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/getweather");
    expect(endpoint?.operationId).toBe("getweather");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/getweather");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_weather")?.path).toBe("/getweather");
  });
});

describe("WeatherClient", () => {
  test("sends license, city and state query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getWeather({ license: "lic-key", city: "San Francisco", state: "CA" });

    expect(result.TempF).toBe("64");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.interzoid.com");
    expect(url.pathname).toBe("/getweather");
    expect(url.searchParams.get("license")).toBe("lic-key");
    expect(url.searchParams.get("city")).toBe("San Francisco");
    expect(url.searchParams.get("state")).toBe("CA");
  });

  test("parses the full weather payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new WeatherClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getWeather({ license: "k", city: "Austin", state: "TX" });

    expect(result.City).toBe("San Francisco");
    expect(result.State).toBe("CA");
    expect(result.Weather).toBe("Partly cloudy");
    expect(result.TempC).toBe("18");
    expect(result.WindMPH).toBe("9");
    expect(result.WindDir).toBe("W");
    expect(result.RelativeHumidity).toBe("72");
    expect(result.VisibilityMiles).toBe("10");
    expect(result.Credits).toBe("4821");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/getweather?");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getWeather({ license: "k", city: "Boston", state: "MA" });

    expect(result.City).toBe("San Francisco");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getWeather({ license: "k", city: "Denver", state: "CO" });

    expect(result.Weather).toBe("Partly cloudy");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "city/state not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWeather({ license: "k", city: "Nowhere", state: "ZZ" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 403 invalid license key", async () => {
    const mock = makeFetch([jsonResponse({ error: "invalid license" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWeather({ license: "bad", city: "Miami", state: "FL" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWeather({ license: "k", city: "Seattle", state: "WA" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a CRLF header injection attempt", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getWeather({ license: "k", city: "Chicago", state: "IL" })).rejects.toThrow(
      "Invalid CRLF sequence in header value",
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a missing license before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getWeather({ license: "", city: "Phoenix", state: "AZ" })).rejects.toThrow(
      "license is required",
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_weather handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetWeatherTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ license: "k", city: "Portland", state: "OR" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.City).toBe("San Francisco");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("city")).toBe("Portland");
    expect(url.searchParams.get("state")).toBe("OR");
  });

  test("get_weather schema rejects an empty license", () => {
    const parsed = GetWeatherInput.safeParse({ license: "", city: "Dallas", state: "TX" });
    expect(parsed.success).toBe(false);
  });

  test("get_weather schema rejects unknown properties", () => {
    const parsed = GetWeatherInput.safeParse({ license: "k", city: "Dallas", state: "TX", unexpected: true });
    expect(parsed.success).toBe(false);
  });
});
