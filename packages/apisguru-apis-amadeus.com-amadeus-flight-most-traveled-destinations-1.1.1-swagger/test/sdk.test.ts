import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FlightMostTraveledDestinationsClient,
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

const SAMPLE_LIST = {
  data: [
    {
      analytics: { flights: { score: 74 }, travelers: { score: 100 } },
      destination: "PAR",
      subType: "TRAVELED",
      type: "air-traffic",
    },
    {
      analytics: { flights: { score: 100 }, travelers: { score: 78 } },
      destination: "BCN",
      subType: "TRAVELED",
      type: "air-traffic",
    },
  ],
  meta: {
    count: 2,
    links: {
      self: "https://test.api.amadeus.com/v1/travel/analytics/air-traffic/traveled?originCityCode=MAD&period=2017-01",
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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /travel/analytics/air-traffic/traveled",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getAirTraffic");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    for (const tool of MCP_TOOLS) {
      expect(`${tool.method} ${tool.path}`).toBe("GET /travel/analytics/air-traffic/traveled");
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("get_air_traffic")?.operationId).toBe("getAirTraffic");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("FlightMostTraveledDestinationsClient", () => {
  test("getAirTraffic sends every query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getAirTraffic({
      originCityCode: "mad",
      period: "2017-01",
      max: 20,
      fields: "analytics,destination",
      pageLimit: 5,
      pageOffset: 10,
      sort: "analytics.travelers.score",
    });

    expect(result.meta?.count).toBe(2);
    expect(result.data[0]?.destination).toBe("PAR");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/travel/analytics/air-traffic/traveled");
    expect(url.searchParams.get("originCityCode")).toBe("MAD");
    expect(url.searchParams.get("period")).toBe("2017-01");
    expect(url.searchParams.get("max")).toBe("20");
    expect(url.searchParams.get("fields")).toBe("analytics,destination");
    expect(url.searchParams.get("page[limit]")).toBe("5");
    expect(url.searchParams.get("page[offset]")).toBe("10");
    expect(url.searchParams.get("sort")).toBe("analytics.travelers.score");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getAirTraffic omits unset optional parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = new FlightMostTraveledDestinationsClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/v1",
    });
    await client.getAirTraffic({ originCityCode: "MAD", period: "2017-01" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/travel/analytics/air-traffic/traveled");
    expect(url.searchParams.get("originCityCode")).toBe("MAD");
    expect(url.searchParams.has("max")).toBe(false);
    expect(url.searchParams.has("fields")).toBe(false);
    expect(url.searchParams.has("page[limit]")).toBe(false);
    expect(url.searchParams.has("sort")).toBe(false);
  });

  test("getAirTraffic validates required and range constrained parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAirTraffic({ originCityCode: "", period: "2017-01" })).rejects.toThrow(
      "originCityCode is required"
    );
    await expect(client.getAirTraffic({ originCityCode: "MADRID", period: "2017-01" })).rejects.toThrow(
      "originCityCode must be a 3 letter IATA city code"
    );
    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "" })).rejects.toThrow(
      "period is required"
    );
    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "2017-13" })).rejects.toThrow(
      "period must use the ISO 8601 YYYY-MM format"
    );
    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "2017-01", max: 51 })).rejects.toThrow(
      "max must be an integer between 1 and 50"
    );
    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "2017-01", max: 0 })).rejects.toThrow(
      "max must be an integer between 1 and 50"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAirTraffic({ originCityCode: "MAD", period: "2017-01" });

    expect(result.data.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_LIST),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAirTraffic({ originCityCode: "MAD", period: "2017-01" });

    expect(result.meta?.count).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 477, status: 400, title: "INVALID FORMAT" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getAirTraffic({ originCityCode: "MAD", period: "2017-01" });
      throw new Error("expected ApiError");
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

    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "2017-01" })).rejects.toBeInstanceOf(
      ApiError
    );
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "2017-01" })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "2017-01" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getAirTraffic({ originCityCode: "MAD", period: "2017-01" })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_air_traffic handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_LIST)]);
    const tool = createGetAirTrafficTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ originCityCode: "MAD", period: "2017-01", max: 10 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data[0]?.destination).toBe("PAR");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/travel/analytics/air-traffic/traveled");
    expect(url.searchParams.get("originCityCode")).toBe("MAD");
    expect(url.searchParams.get("max")).toBe("10");
  });

  test("schema rejects invalid and unknown input", () => {
    expect(GetAirTrafficInput.safeParse({ originCityCode: "MA", period: "2017-01" }).success).toBe(false);
    expect(GetAirTrafficInput.safeParse({ originCityCode: "MAD", period: "2017" }).success).toBe(false);
    expect(GetAirTrafficInput.safeParse({ originCityCode: "MAD", period: "2017-01", max: 51 }).success).toBe(
      false
    );
    expect(
      GetAirTrafficInput.safeParse({ originCityCode: "MAD", period: "2017-01", sort: "unknown" }).success
    ).toBe(false);
    expect(
      GetAirTrafficInput.safeParse({ originCityCode: "MAD", period: "2017-01", unexpected: true }).success
    ).toBe(false);
    expect(GetAirTrafficInput.safeParse({ originCityCode: "MAD", period: "2017-01" }).success).toBe(true);
  });
});
