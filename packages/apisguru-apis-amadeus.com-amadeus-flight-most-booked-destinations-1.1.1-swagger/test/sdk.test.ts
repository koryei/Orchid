import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FlightMostBookedDestinationsClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetAirTrafficInput,
  MCP_TOOLS,
  createGetAirTrafficTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_REPORT = {
  data: [
    {
      analytics: { flights: { score: 100 }, travelers: { score: 100 } },
      destination: "PAR",
      subType: "BOOKED",
      type: "air-traffic",
    },
    {
      analytics: { flights: { score: 61 }, travelers: { score: 80 } },
      destination: "TCI",
      subType: "BOOKED",
      type: "air-traffic",
    },
  ],
  meta: {
    count: 2,
    links: {
      self: "https://test.api.amadeus.com/v1/travel/analytics/air-traffic/booked?originCityCode=MAD&period=2017-08",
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
    const entry = SDK_ENDPOINTS[0];
    expect(entry?.method).toBe("GET");
    expect(entry?.path).toBe("/travel/analytics/air-traffic/booked");
    expect(entry?.operationId).toBe("getAirTraffic");
  });

  test("MCP_TOOLS covers the OpenAPI operation with a strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/travel/analytics/air-traffic/booked");
    expect(tool?.operationId).toBe("getAirTraffic");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description ?? "").length).toBeGreaterThan(0);
    expect(findTool("get_air_traffic")?.operationId).toBe("getAirTraffic");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("FlightMostBookedDestinationsClient", () => {
  test("getAirTraffic sends every query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPORT)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getAirTraffic({
      originCityCode: "MAD",
      period: "2017-08",
      max: 25,
      fields: "-travelers",
      pageLimit: 5,
      pageOffset: 10,
      sort: "analytics.flights.score",
    });

    expect(result.meta?.count).toBe(2);
    expect(result.data[0]?.destination).toBe("PAR");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/travel/analytics/air-traffic/booked");
    expect(url.searchParams.get("originCityCode")).toBe("MAD");
    expect(url.searchParams.get("period")).toBe("2017-08");
    expect(url.searchParams.get("max")).toBe("25");
    expect(url.searchParams.get("fields")).toBe("-travelers");
    expect(url.searchParams.get("page[limit]")).toBe("5");
    expect(url.searchParams.get("page[offset]")).toBe("10");
    expect(url.searchParams.get("sort")).toBe("analytics.flights.score");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getAirTraffic omits unset optional parameters and normalizes the city code", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPORT)]);
    const client = new FlightMostBookedDestinationsClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/v1",
    });
    await client.getAirTraffic({ originCityCode: "bos", period: "2011-01" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/travel/analytics/air-traffic/booked");
    expect(url.searchParams.get("originCityCode")).toBe("BOS");
    expect(url.searchParams.get("period")).toBe("2011-01");
    expect(url.searchParams.has("max")).toBe(false);
    expect(url.searchParams.has("fields")).toBe(false);
    expect(url.searchParams.has("page[limit]")).toBe(false);
    expect(url.searchParams.has("page[offset]")).toBe(false);
    expect(url.searchParams.has("sort")).toBe(false);
  });

  test("getAirTraffic validates required parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPORT)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAirTraffic({ originCityCode: "", period: "2017-08" })).rejects.toThrow(
      "originCityCode is required"
    );
    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "" })).rejects.toThrow(
      "period is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("getAirTraffic rejects malformed origin codes and periods", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPORT)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAirTraffic({ originCityCode: "MAD1", period: "2017-08" })).rejects.toThrow(
      "originCityCode must be a 3 letter IATA city code"
    );
    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "2017-8" })).rejects.toThrow(
      "period must use the YYYY-MM format"
    );
    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "2017-13" })).rejects.toThrow(
      "period must use the YYYY-MM format"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("getAirTraffic rejects out-of-range numeric options", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPORT)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "2017-08", max: 0 })).rejects.toThrow(
      "max must be an integer between 1 and 50"
    );
    await expect(
      client.getAirTraffic({ originCityCode: "MAD", period: "2017-08", max: 51 })
    ).rejects.toThrow("max must be an integer between 1 and 50");
    await expect(
      client.getAirTraffic({ originCityCode: "MAD", period: "2017-08", pageLimit: -1 })
    ).rejects.toThrow("pageLimit must be a non-negative integer");
    await expect(
      client.getAirTraffic({ originCityCode: "MAD", period: "2017-08", pageOffset: -3 })
    ).rejects.toThrow("pageOffset must be a non-negative integer");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_REPORT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAirTraffic({ originCityCode: "MAD", period: "2017-08" });

    expect(result.data.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_REPORT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAirTraffic({ originCityCode: "MAD", period: "2017-08" });

    expect(result.data[1]?.destination).toBe("TCI");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 32171, status: 400, title: "MANDATORY DATA MISSING" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getAirTraffic({ originCityCode: "MAD", period: "2017-08" });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect(apiError.name).toBe("ApiError");
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getAirTraffic({ originCityCode: "MAD", period: "2017-08" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(
      client.getAirTraffic({ originCityCode: "MAD", period: "2017-08" })
    ).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPORT)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(
      client.getAirTraffic({ originCityCode: "MAD", period: "2017-08" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPORT)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.getAirTraffic({ originCityCode: "MAD", period: "2017-08" })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_air_traffic handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPORT)]);
    const tool = createGetAirTrafficTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ originCityCode: "MAD", period: "2017-08", max: 10 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data.length).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/travel/analytics/air-traffic/booked");
    expect(url.searchParams.get("originCityCode")).toBe("MAD");
    expect(url.searchParams.get("period")).toBe("2017-08");
    expect(url.searchParams.get("max")).toBe("10");
  });

  test("schemas reject invalid and unknown input", () => {
    expect(GetAirTrafficInput.safeParse({ originCityCode: "MA", period: "2017-08" }).success).toBe(false);
    expect(GetAirTrafficInput.safeParse({ originCityCode: "MAD", period: "08-2017" }).success).toBe(false);
    expect(
      GetAirTrafficInput.safeParse({ originCityCode: "MAD", period: "2017-08", max: 51 }).success
    ).toBe(false);
    expect(
      GetAirTrafficInput.safeParse({ originCityCode: "MAD", period: "2017-08", sort: "destination" }).success
    ).toBe(false);
    expect(
      GetAirTrafficInput.safeParse({ originCityCode: "MAD", period: "2017-08", unexpected: true }).success
    ).toBe(false);
  });

  test("get_air_traffic handler rejects input that fails schema validation", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPORT)]);
    const tool = createGetAirTrafficTool({ fetch: mock.fetch });

    await expect(tool.handler({ originCityCode: "M", period: "2017-08" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});
