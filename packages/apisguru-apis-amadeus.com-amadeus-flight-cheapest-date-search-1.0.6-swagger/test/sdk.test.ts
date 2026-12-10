import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FlightCheapestDateSearchClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { FlightDatesInput, MCP_TOOLS, createFlightDatesTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_DATES = {
  data: [
    {
      departureDate: "2020-07-29",
      destination: "MUC",
      links: {
        flightDestinations:
          "https://test.api.amadeus.com/v1/shopping/flight-destinations?origin=MAD&departureDate=2020-07-24,2021-01-19",
        flightOffers:
          "https://test.api.amadeus.com/v2/shopping/flight-offers?originLocationCode=MAD&destinationLocationCode=MUC",
      },
      origin: "MAD",
      price: { total: "98.53" },
      returnDate: "2020-07-30",
      type: "flight-date",
    },
    {
      departureDate: "2020-07-29",
      destination: "MUC",
      origin: "MAD",
      price: { total: "101.20" },
      returnDate: "2020-07-31",
      type: "flight-date",
    },
  ],
  dictionaries: {
    currencies: { EUR: "EURO" },
    locations: { MAD: "MADRID" },
  },
  meta: {
    count: 2,
    links: { self: "https://test.api.amadeus.com/v1/shopping/flight-dates?origin=MAD&destination=MUC" },
    defaults: { departureDate: "2011-09-10,2011-09-15", duration: "2,5", nonStop: false, oneWay: false, viewBy: "DURATION" },
  },
};

const MINIMAL_PARAMS = { origin: "MAD", destination: "MUC" };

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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(["GET /shopping/flight-dates"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getFlightDates");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("GET");
      expect(tool.path).toBe("/shopping/flight-dates");
      expect(tool.operationId).toBe("getFlightDates");
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("get_flight_dates")?.operationId).toBe("getFlightDates");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("FlightCheapestDateSearchClient", () => {
  test("getFlightDates sends every query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATES)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getFlightDates({
      origin: "MAD",
      destination: "MUC",
      departureDate: "2020-07-24,2021-01-19",
      oneWay: false,
      duration: "1,15",
      nonStop: false,
      maxPrice: 500,
      viewBy: "DURATION",
    });

    expect(result.meta?.count).toBe(2);
    expect(result.data?.[0]?.price?.total).toBe("98.53");
    expect(result.dictionaries?.locations?.MAD).toBe("MADRID");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/shopping/flight-dates");
    expect(url.searchParams.get("origin")).toBe("MAD");
    expect(url.searchParams.get("destination")).toBe("MUC");
    expect(url.searchParams.get("departureDate")).toBe("2020-07-24,2021-01-19");
    expect(url.searchParams.get("oneWay")).toBe("false");
    expect(url.searchParams.get("duration")).toBe("1,15");
    expect(url.searchParams.get("nonStop")).toBe("false");
    expect(url.searchParams.get("maxPrice")).toBe("500");
    expect(url.searchParams.get("viewBy")).toBe("DURATION");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getFlightDates omits optional parameters and supports a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATES)]);
    const client = new FlightCheapestDateSearchClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.getFlightDates(MINIMAL_PARAMS);

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/shopping/flight-dates");
    expect(url.searchParams.get("origin")).toBe("MAD");
    expect(url.searchParams.get("destination")).toBe("MUC");
    expect(url.searchParams.has("departureDate")).toBe(false);
    expect(url.searchParams.has("oneWay")).toBe(false);
    expect(url.searchParams.has("duration")).toBe(false);
    expect(url.searchParams.has("nonStop")).toBe(false);
    expect(url.searchParams.has("maxPrice")).toBe(false);
    expect(url.searchParams.has("viewBy")).toBe(false);
  });

  test("getFlightDates validates its parameters before any request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATES)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getFlightDates({ origin: "", destination: "MUC" })).rejects.toThrow("origin is required");
    await expect(client.getFlightDates({ origin: "MAD", destination: "MU" })).rejects.toThrow(
      "destination must be a 3 letter IATA code"
    );
    await expect(client.getFlightDates({ ...MINIMAL_PARAMS, maxPrice: -1 })).rejects.toThrow(
      "maxPrice must be a positive integer without decimals"
    );
    await expect(client.getFlightDates({ ...MINIMAL_PARAMS, maxPrice: 12.5 })).rejects.toThrow(
      "maxPrice must be a positive integer without decimals"
    );
    await expect(
      client.getFlightDates({ ...MINIMAL_PARAMS, oneWay: true, duration: "2,5" })
    ).rejects.toThrow("duration must not be set when oneWay is true");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_DATES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getFlightDates(MINIMAL_PARAMS);

    expect(result.meta?.count).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_DATES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getFlightDates(MINIMAL_PARAMS);

    expect(result.data?.length).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ code: 32171, status: 400, title: "MANDATORY DATA MISSING" }] }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getFlightDates(MINIMAL_PARAMS);
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      const body = apiError.body as { errors: Array<{ code: number }> };
      expect(body.errors[0]?.code).toBe(32171);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getFlightDates(MINIMAL_PARAMS)).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getFlightDates(MINIMAL_PARAMS)).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection and unsupported base URL protocols", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATES)]);
    const injected = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.getFlightDates(MINIMAL_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");

    const fileClient = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });
    await expect(fileClient.getFlightDates(MINIMAL_PARAMS)).rejects.toThrow("Unsupported protocol");

    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_flight_dates handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DATES)]);
    const tool = createFlightDatesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ origin: "MAD", destination: "MUC", viewBy: "WEEK" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.[1]?.price?.total).toBe("101.20");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/shopping/flight-dates");
    expect(url.searchParams.get("viewBy")).toBe("WEEK");
  });

  test("schema rejects invalid, incomplete and unknown input", () => {
    expect(FlightDatesInput.safeParse({ origin: "M", destination: "MUC" }).success).toBe(false);
    expect(FlightDatesInput.safeParse({ origin: "MAD", destination: "MUC", viewBy: "MONTH" }).success).toBe(false);
    expect(FlightDatesInput.safeParse({ origin: "MAD", destination: "MUC", maxPrice: -5 }).success).toBe(false);
    expect(FlightDatesInput.safeParse({ origin: "MAD", destination: "MUC", unexpected: true }).success).toBe(false);
    expect(FlightDatesInput.safeParse({ destination: "MUC" }).success).toBe(false);
    expect(FlightDatesInput.safeParse(MINIMAL_PARAMS).success).toBe(true);
  });
});
