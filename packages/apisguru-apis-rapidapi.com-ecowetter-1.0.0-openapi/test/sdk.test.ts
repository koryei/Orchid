import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MAX_RANGE_DAYS,
  SDK_ENDPOINTS,
  EcowetterClient,
  createClient,
} from "../src/client.js";
import { GetHistoryInput, MCP_TOOLS, createGetHistoryTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE = {
  address: "52.4676201,13.5280284",
  description: "Similar temperatures continuing with a chance of rain Sunday & Monday.",
  latitude: 52.4676201,
  longitude: 13.5280284,
  resolvedAddress: "52.4676201,13.5280284",
  timezone: "Europe/Berlin",
  tzoffset: 1,
  stations: {
    EDDB: {
      id: "EDDB",
      name: "EDDB",
      latitude: 52.38,
      longitude: 13.52,
      distance: 9769,
      contribution: 0,
      quality: 50,
      useCount: 0,
    },
  },
  days: [
    {
      date: "2022-10-31",
      datetime: "2022-10-31",
      datetimeEpoch: 1667170800,
      description: "Cloudy skies throughout the day.",
      conditions: "Overcast",
      icon: "cloudy",
      source: "comb",
      stations: ["EDDB", "E2835"],
      tempC: 12.5,
      tempmaxC: 18,
      tempminC: 9,
      feelslike: 12.3,
      humidity: 93,
      dew: 11.3,
      pressure: 1019.6,
      precip: 0,
      precipitation: 0,
      precipcover: 0,
      precipprob: 4.8,
      snow: 0,
      snowdepth: 0,
      winddir: 221,
      windspeed: 13,
      windgust: 17.6,
      cloudcover: 100,
      solarradiation: 100.4,
      solarenergy: 6.2,
      uvindex: 3,
      visibility: 13.2,
      severerisk: 10,
      sunrise: "06:59:56",
      sunriseEpoch: 1667195996,
      sunset: "16:38:18",
      sunsetEpoch: 1667230698,
      moonphase: 0.21,
      normal: { tempmax: [7.1, 12, 18.7], tempmin: [-2.2, 5.1, 13.3] },
      hours: [
        {
          datetime: "00:00:00",
          tempC: 10,
          humidity: 100,
          conditions: "Clear",
          icon: "clear-night",
          source: "obs",
          stations: ["EDDB"],
        },
      ],
    },
  ],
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
  test("SDK_ENDPOINTS and MCP_TOOLS both cover GET /public/history", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/public/history");
    expect(endpoint?.operationId).toBe("getPublicHistory");

    const tool = MCP_TOOLS.find((entry) => entry.method === "GET" && entry.path === "/public/history");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("get_public_history")?.path).toBe("/public/history");
  });
});

describe("EcowetterClient", () => {
  test("sends q, from and to as query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getHistory({
      q: "Berlin, Reichstag",
      from: "2021-01-01",
      to: "2022-01-01",
    });

    expect(result.timezone).toBe("Europe/Berlin");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ecowetter.de");
    expect(url.pathname).toBe("/public/history");
    expect(url.searchParams.get("q")).toBe("Berlin, Reichstag");
    expect(url.searchParams.get("from")).toBe("2021-01-01");
    expect(url.searchParams.get("to")).toBe("2022-01-01");
  });

  test("serialises lat and lon coordinates", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new EcowetterClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getHistory({ lat: 52.4676201, lon: 13.5280284 });

    expect(result.days?.[0]?.date).toBe("2022-10-31");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("lat")).toBe("52.4676201");
    expect(url.searchParams.get("lon")).toBe("13.5280284");
    expect(url.searchParams.has("q")).toBe(false);
  });

  test("parses nested day, hour, normal and station payloads", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getHistory({ q: "Berlin" });

    const day = result.days?.[0];
    expect(day?.conditions).toBe("Overcast");
    expect(day?.hours?.[0]?.icon).toBe("clear-night");
    expect(day?.normal?.tempmax).toEqual([7.1, 12, 18.7]);
    expect(result.stations?.EDDB?.quality).toBe(50);
  });

  test("appends an Authorization header when an api key is configured", async () => {
    const calls: { headers?: Headers }[] = [];
    const impl = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      calls.push({ headers: init?.headers as Headers });
      return jsonResponse(SAMPLE);
    };
    const client = createClient({ fetch: impl as typeof globalThis.fetch, apiKey: "token-value" });
    await client.getHistory({ q: "Berlin" });

    expect(calls[0]?.headers?.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getHistory({ q: "Berlin" });

    expect(result.address).toBe("52.4676201,13.5280284");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getHistory({ q: "Berlin" });

    expect(result.days?.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getHistory({ q: "Nowhere" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getHistory({ q: "Berlin" })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
      baseDelayMs: 1,
    });

    await expect(client.getHistory({ q: "Berlin" })).rejects.toThrow();
  });

  test("rejects malformed dates and oversized ranges before any request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getHistory({ from: "01-01-2021" })).rejects.toThrow("YYYY-MM-DD");
    await expect(client.getHistory({ from: "2021-01-01", to: "2020-01-01" })).rejects.toThrow(
      "to must not be earlier than from"
    );
    await expect(client.getHistory({ from: "2020-01-01", to: "2022-01-01" })).rejects.toThrow(
      `${MAX_RANGE_DAYS} day maximum`
    );
    await expect(client.getHistory({ lat: 52.5 })).rejects.toThrow("lat and lon must be supplied together");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_public_history handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createGetHistoryTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ q: "Berlin", from: "2021-01-01", to: "2022-01-01" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.days?.[0]?.tempC).toBe(12.5);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("from")).toBe("2021-01-01");
  });

  test("schema accepts coordinates and rejects a lone latitude", () => {
    expect(GetHistoryInput.safeParse({ lat: 52.5, lon: 13.5 }).success).toBe(true);
    expect(GetHistoryInput.safeParse({ lat: 52.5 }).success).toBe(false);
  });

  test("schema rejects bad dates, inverted ranges and unknown properties", () => {
    expect(GetHistoryInput.safeParse({ from: "2021/01/01" }).success).toBe(false);
    expect(GetHistoryInput.safeParse({ from: "2022-01-01", to: "2021-01-01" }).success).toBe(false);
    expect(GetHistoryInput.safeParse({ q: "Berlin", unexpected: true }).success).toBe(false);
  });
});
