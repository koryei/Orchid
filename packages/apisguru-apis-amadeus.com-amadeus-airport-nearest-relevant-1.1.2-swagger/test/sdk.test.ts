import { describe, expect, test } from "bun:test";
import {
  AirportNearestRelevantClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  NearestRelevantAirportsInput,
  createNearestRelevantAirportsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_AIRPORT = {
  type: "location",
  subType: "AIRPORT",
  name: "HEATHROW",
  detailedName: "LONDON/GB:HEATHROW",
  timeZoneOffset: "+01:00",
  iataCode: "LHR",
  address: {
    cityCode: "LON",
    cityName: "LONDON",
    countryCode: "GB",
    countryName: "UNITED KINGDOM",
    regionCode: "EUROP",
  },
  analytics: { flights: { score: 39 }, travelers: { score: 45 } },
  distance: { unit: "KM", value: 11 },
  geoCode: { latitude: 51.47294, longitude: -0.45061 },
  relevance: 350.54587,
};

const SAMPLE_COLLECTION = {
  data: [SAMPLE_AIRPORT, { ...SAMPLE_AIRPORT, iataCode: "LGW", name: "GATWICK", relevance: 53.62667 }],
  meta: {
    count: 32,
    links: {
      self: "https://test.api.amadeus.com/v1/reference-data/locations/airports?latitude=51.57285&longitude=-0.44161",
      next: "https://test.api.amadeus.com/v1/reference-data/locations/airports?page%5Boffset%5D=10",
    },
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/vnd.amadeus+json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/vnd.amadeus+json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({ url: String(input), method: init?.method ?? "GET", headers });
    return queue.shift() ?? jsonResponse({ errors: [{ status: 500 }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /reference-data/locations/airports",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getNearestRelevantAirports");
  });

  test("MCP_TOOLS covers the OpenAPI operation with a schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(`${tool?.method} ${tool?.path}`).toBe("GET /reference-data/locations/airports");
    expect(tool?.operationId).toBe("getNearestRelevantAirports");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description ?? "").length).toBeGreaterThan(0);
    expect(findTool("get_nearest_relevant_airports")?.operationId).toBe("getNearestRelevantAirports");
    expect(findTool("unknown_tool")).toBeUndefined();
  });
});

describe("AirportNearestRelevantClient", () => {
  test("getNearestRelevantAirports sends every query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getNearestRelevantAirports({
      latitude: 51.57285,
      longitude: -0.44161,
      radius: 250,
      pageLimit: 10,
      pageOffset: 20,
      sort: "distance",
    });

    expect(result.meta?.count).toBe(32);
    expect(result.data[0]?.iataCode).toBe("LHR");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/reference-data/locations/airports");
    expect(url.searchParams.get("latitude")).toBe("51.57285");
    expect(url.searchParams.get("longitude")).toBe("-0.44161");
    expect(url.searchParams.get("radius")).toBe("250");
    expect(url.searchParams.get("page[limit]")).toBe("10");
    expect(url.searchParams.get("page[offset]")).toBe("20");
    expect(url.searchParams.get("sort")).toBe("distance");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getNearestRelevantAirports omits unset optional parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_COLLECTION)]);
    const client = new AirportNearestRelevantClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.getNearestRelevantAirports({ latitude: 48.35, longitude: 11.78 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/locations/airports");
    expect(url.searchParams.get("latitude")).toBe("48.35");
    expect(url.searchParams.get("longitude")).toBe("11.78");
    expect(url.searchParams.has("radius")).toBe(false);
    expect(url.searchParams.has("page[limit]")).toBe(false);
    expect(url.searchParams.has("page[offset]")).toBe(false);
    expect(url.searchParams.has("sort")).toBe(false);
  });

  test("getNearestRelevantAirports rejects out-of-range coordinates and radius", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getNearestRelevantAirports({ latitude: 91, longitude: 0 })).rejects.toThrow(
      "latitude must be between -90 and 90"
    );
    await expect(client.getNearestRelevantAirports({ latitude: 0, longitude: -181 })).rejects.toThrow(
      "longitude must be between -180 and 180"
    );
    await expect(client.getNearestRelevantAirports({ latitude: 10, longitude: 10, radius: 501 })).rejects.toThrow(
      "radius must be an integer between 0 and 500"
    );
    await expect(client.getNearestRelevantAirports({ latitude: 10, longitude: 10, radius: 10.5 })).rejects.toThrow(
      "radius must be an integer between 0 and 500"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_COLLECTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getNearestRelevantAirports({ latitude: 51.5, longitude: -0.44 });

    expect(result.data.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 before giving up with an ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });

    await expect(client.getNearestRelevantAirports({ latitude: 1, longitude: 1 })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 477, status: 400, title: "INVALID FORMAT" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getNearestRelevantAirports({ latitude: 51.5, longitude: -0.44 });
      throw new Error("expected ApiError to be thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect(apiError.body).toEqual({ errors: [{ code: 477, status: 400, title: "INVALID FORMAT" }] });
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getNearestRelevantAirports({ latitude: 1, longitude: 1 })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getNearestRelevantAirports({ latitude: 1, longitude: 1 })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection and unsupported base URL protocols", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_COLLECTION)]);
    const injected = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.getNearestRelevantAirports({ latitude: 1, longitude: 1 })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const unsafe = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });
    await expect(unsafe.getNearestRelevantAirports({ latitude: 1, longitude: 1 })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handler", () => {
  test("get_nearest_relevant_airports validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_COLLECTION)]);
    const tool = createNearestRelevantAirportsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ latitude: 51.57285, longitude: -0.44161, sort: "relevance" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data[0]?.name).toBe("HEATHROW");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/locations/airports");
    expect(url.searchParams.get("latitude")).toBe("51.57285");
    expect(url.searchParams.get("sort")).toBe("relevance");
  });

  test("the input schema rejects invalid and unknown input", () => {
    expect(NearestRelevantAirportsInput.safeParse({ latitude: 100, longitude: 0 }).success).toBe(false);
    expect(NearestRelevantAirportsInput.safeParse({ latitude: 0, longitude: 0, radius: 900 }).success).toBe(false);
    expect(NearestRelevantAirportsInput.safeParse({ latitude: 0, longitude: 0, sort: "name" }).success).toBe(false);
    expect(NearestRelevantAirportsInput.safeParse({ latitude: 0, longitude: 0, extra: true }).success).toBe(false);
    expect(NearestRelevantAirportsInput.safeParse({ latitude: 0 }).success).toBe(false);
    expect(NearestRelevantAirportsInput.safeParse({ latitude: 0, longitude: 0 }).success).toBe(true);
  });
});
