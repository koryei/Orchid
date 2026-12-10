import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TravelRecommendationsClient,
  createClient,
} from "../src/client.js";
import {
  GetRecommendedLocationsInput,
  MCP_TOOLS,
  createGetRecommendedLocationsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_RECOMMENDATIONS = {
  data: [
    {
      geoCode: { latitude: 48.85755, longitude: 2.34276 },
      iataCode: "PAR",
      name: "PARIS",
      relevance: 0.71,
      subtype: "CITY",
      type: "recommended-location",
    },
    {
      geoCode: { latitude: 40.41654, longitude: -3.70348 },
      iataCode: "MAD",
      name: "MADRID",
      relevance: 0.68,
      subtype: "CITY",
      type: "recommended-location",
    },
  ],
  meta: {
    count: 2,
    links: {
      self: "https://test.api.amadeus.com/v1/reference-data/recommended-locations?cityCodes=PAR&travelerCountryCode=FR",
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
  test("SDK_ENDPOINTS covers the OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/reference-data/recommended-locations");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getRecommendedLocation");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/reference-data/recommended-locations");
    expect(tool?.operationId).toBe("getRecommendedLocation");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description.length ?? 0) > 0).toBe(true);
    expect(findTool("get_recommended_locations")?.operationId).toBe("getRecommendedLocation");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("TravelRecommendationsClient", () => {
  test("getRecommendedLocations sends every query parameter and auth headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECOMMENDATIONS)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getRecommendedLocations({
      cityCodes: "PAR,LON",
      travelerCountryCode: "FR",
      destinationCountryCodes: "US,ES",
    });

    expect(result.meta?.count).toBe(2);
    expect(result.data[0]?.iataCode).toBe("PAR");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/reference-data/recommended-locations");
    expect(url.searchParams.get("cityCodes")).toBe("PAR,LON");
    expect(url.searchParams.get("travelerCountryCode")).toBe("FR");
    expect(url.searchParams.get("destinationCountryCodes")).toBe("US,ES");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getRecommendedLocations omits optional parameters when unset", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECOMMENDATIONS)]);
    const client = new TravelRecommendationsClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/v1",
    });
    await client.getRecommendedLocations({ cityCodes: "PAR" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/recommended-locations");
    expect(url.searchParams.get("cityCodes")).toBe("PAR");
    expect(url.searchParams.has("travelerCountryCode")).toBe(false);
    expect(url.searchParams.has("destinationCountryCodes")).toBe(false);
  });

  test("getRecommendedLocations rejects invalid city and country codes", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECOMMENDATIONS)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getRecommendedLocations({ cityCodes: "" })).rejects.toThrow(
      "cityCodes is required"
    );
    await expect(client.getRecommendedLocations({ cityCodes: "PA R<script>" })).rejects.toThrow(
      "cityCodes must be a comma separated list of IATA city codes"
    );
    await expect(
      client.getRecommendedLocations({ cityCodes: "PAR", travelerCountryCode: "FRA" })
    ).rejects.toThrow("travelerCountryCode must be a 2-letter ISO 3166-1 alpha-2 country code");
    await expect(
      client.getRecommendedLocations({ cityCodes: "PAR", destinationCountryCodes: "US,ESP" })
    ).rejects.toThrow("destinationCountryCodes must be a 2-letter ISO 3166-1 alpha-2 country code");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, {
        "Retry-After": "0",
      }),
      jsonResponse(SAMPLE_RECOMMENDATIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getRecommendedLocations({ cityCodes: "PAR" });

    expect(result.data.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_RECOMMENDATIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getRecommendedLocations({ cityCodes: "PAR" });

    expect(result.meta?.count).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse(
        { errors: [{ code: 477, status: 400, title: "INVALID FORMAT", detail: "invalid query parameter format" }] },
        400
      ),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getRecommendedLocations({ cityCodes: "PAR" });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      const body = apiError.body as { errors: { code: number }[] };
      expect(body.errors[0]?.code).toBe(477);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getRecommendedLocations({ cityCodes: "PAR" })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getRecommendedLocations({ cityCodes: "PAR" })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECOMMENDATIONS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getRecommendedLocations({ cityCodes: "PAR" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECOMMENDATIONS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getRecommendedLocations({ cityCodes: "PAR" })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_recommended_locations handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RECOMMENDATIONS)]);
    const tool = createGetRecommendedLocationsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ cityCodes: "PAR", travelerCountryCode: "FR" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data[1]?.name).toBe("MADRID");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("cityCodes")).toBe("PAR");
    expect(url.searchParams.get("travelerCountryCode")).toBe("FR");
  });

  test("schema rejects invalid and unknown input", () => {
    expect(GetRecommendedLocationsInput.safeParse({ cityCodes: "PAR<script>" }).success).toBe(false);
    expect(GetRecommendedLocationsInput.safeParse({ cityCodes: "" }).success).toBe(false);
    expect(GetRecommendedLocationsInput.safeParse({}).success).toBe(false);
    expect(
      GetRecommendedLocationsInput.safeParse({ cityCodes: "PAR", travelerCountryCode: "FRA" }).success
    ).toBe(false);
    expect(
      GetRecommendedLocationsInput.safeParse({ cityCodes: "PAR", destinationCountryCodes: "US,ESP" })
        .success
    ).toBe(false);
    expect(GetRecommendedLocationsInput.safeParse({ cityCodes: "PAR", unexpected: true }).success).toBe(
      false
    );
    expect(GetRecommendedLocationsInput.safeParse({ cityCodes: "PAR,LON" }).success).toBe(true);
  });
});
