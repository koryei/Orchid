import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  FlightPriceAnalysisApiError,
  FlightPriceAnalysisClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/vnd.amadeus+json" },
  });
}

const BASE = "https://test.api.amadeus.com/v1";
const METRICS_PATH = "/analytics/itinerary-price-metrics";

const metricsPayload = {
  data: [
    {
      type: "itinerary-price-metric",
      origin: { iataCode: "MAD" },
      destination: { iataCode: "CDG" },
      departureDate: "2021-03-21",
      currencyCode: "EUR",
      oneWay: false,
      transportType: "FLIGHT",
      priceMetrics: [
        { amount: "43.27", quartileRanking: "MINIMUM" },
        { amount: "228.65", quartileRanking: "FIRST" },
        { amount: "231.03", quartileRanking: "MEDIUM" },
        { amount: "234.48", quartileRanking: "THIRD" },
        { amount: "442.62", quartileRanking: "MAXIMUM" },
      ],
    },
  ],
  meta: { count: 1 },
};

const requiredParams = {
  originIataCode: "MAD",
  destinationIataCode: "CDG",
  departureDate: "2021-03-21",
};

describe("FlightPriceAnalysisClient", () => {
  test("defaults to the documented v1 base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl(METRICS_PATH)).toBe(`${BASE}${METRICS_PATH}`);
  });

  test("GETs the metrics path with every query parameter encoded", async () => {
    const { fetch, calls } = mockFetch(() => json(metricsPayload));
    const client = new FlightPriceAnalysisClient({ fetch, headers: { Authorization: "Bearer t" } });

    const res = await client.getItineraryPriceMetrics({
      ...requiredParams,
      currencyCode: "USD",
      oneWay: true,
    });

    expect(res.data?.[0]?.origin?.iataCode).toBe("MAD");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.headers.get("Authorization")).toBe("Bearer t");
    expect(call.headers.get("Accept")).toBe("application/vnd.amadeus+json");
    const url = new URL(call.url);
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe(`/v1${METRICS_PATH}`);
    expect(url.searchParams.get("originIataCode")).toBe("MAD");
    expect(url.searchParams.get("destinationIataCode")).toBe("CDG");
    expect(url.searchParams.get("departureDate")).toBe("2021-03-21");
    expect(url.searchParams.get("currencyCode")).toBe("USD");
    expect(url.searchParams.get("oneWay")).toBe("true");
  });

  test("omits optional query parameters when they are not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(metricsPayload));
    const client = new FlightPriceAnalysisClient({ fetch });

    await client.getItineraryPriceMetrics(requiredParams);

    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.searchParams.has("currencyCode")).toBe(false);
    expect(url.searchParams.has("oneWay")).toBe(false);
    expect(url.searchParams.get("originIataCode")).toBe("MAD");
  });

  test("retries on 429 honouring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json(metricsPayload);
    });
    const client = new FlightPriceAnalysisClient({ fetch, maxRetries: 2 });

    const res = await client.getItineraryPriceMetrics(requiredParams);

    expect(res.meta?.count).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 502/503 up to maxRetries and then surfaces the error", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new FlightPriceAnalysisClient({ fetch, maxRetries: 2 });

    await expect(client.getItineraryPriceMetrics(requiredParams)).rejects.toBeInstanceOf(
      FlightPriceAnalysisApiError
    );
    expect(calls).toHaveLength(3);
  });

  test("throws FlightPriceAnalysisApiError with the parsed body on 400", async () => {
    const errorBody = {
      errors: [
        { code: 32171, status: 400, title: "MANDATORY DATA MISSING", detail: "Missing parameter" },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(errorBody, 400));
    const client = new FlightPriceAnalysisClient({ fetch });

    let caught: unknown;
    try {
      await client.getItineraryPriceMetrics(requiredParams);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FlightPriceAnalysisApiError);
    const apiError = caught as FlightPriceAnalysisApiError;
    expect(apiError.status).toBe(400);
    const body = apiError.body as JsonObject;
    expect(Array.isArray(body.errors)).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("does not retry a non-retryable 500", async () => {
    const { fetch, calls } = mockFetch(() => new Response("boom", { status: 500 }));
    const client = new FlightPriceAnalysisClient({ fetch, maxRetries: 2 });

    await expect(client.getItineraryPriceMetrics(requiredParams)).rejects.toBeInstanceOf(
      FlightPriceAnalysisApiError
    );
    expect(calls).toHaveLength(1);
  });

  test("aborts when the configured timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new FlightPriceAnalysisClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getItineraryPriceMetrics(requiredParams)).rejects.toThrow();
  });

  test("honours a custom base URL for sandbox environments", () => {
    const client = new FlightPriceAnalysisClient({ baseUrl: "https://sandbox.example.com/v2/" });
    const url = new URL(client.buildUrl(METRICS_PATH, { oneWay: "false" }));
    expect(url.origin).toBe("https://sandbox.example.com");
    expect(url.pathname).toBe(`/v2${METRICS_PATH}`);
    expect(url.searchParams.get("oneWay")).toBe("false");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the single documented GET operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint.method).toBe("GET");
    expect(endpoint.path).toBe(METRICS_PATH);
    expect(endpoint.operationId).toBe("get-itinerary-price-metrics");
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    expect(listed[0]?.name).toBe("get_itinerary_price_metrics");
    expect(listed[0]?.description.length).toBeGreaterThan(0);
    expect(typeof listed[0]?.inputSchema.safeParse).toBe("function");
  });

  test("input schema rejects invalid payloads", () => {
    const tool = findTool("get_itinerary_price_metrics");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...requiredParams, originIataCode: "MADRID" }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ ...requiredParams, departureDate: "21/03/2021" }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse(requiredParams).success).toBe(true);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json(metricsPayload));
    const client = new FlightPriceAnalysisClient({ fetch });

    const res = await callTool(
      "get_itinerary_price_metrics",
      { ...requiredParams, currencyCode: "EUR" },
      client
    );

    const payload = res as { data?: Array<{ priceMetrics?: unknown[] }> };
    expect(payload.data?.[0]?.priceMetrics).toHaveLength(5);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(new URL(call.url).pathname).toBe(`/v1${METRICS_PATH}`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FlightPriceAnalysisClient({ fetch });

    await expect(callTool("get_itinerary_price_metrics", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
