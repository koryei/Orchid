import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FlightInspirationSearchClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  FlightDestinationsInput,
  MCP_TOOLS,
  createFlightDestinationsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_DESTINATIONS = {
  data: [
    {
      type: "flight-destination",
      origin: "MAD",
      destination: "ALC",
      departureDate: "2020-10-23",
      returnDate: "2020-10-26",
      price: { total: "52.52" },
    },
    {
      type: "flight-destination",
      origin: "MAD",
      destination: "LON",
      departureDate: "2020-10-22",
      returnDate: "2020-10-25",
      price: { total: "71.15" },
    },
  ],
  dictionaries: {
    currencies: { EUR: "EURO" },
    locations: { MAD: { detailedName: "ADOLFO SUAREZ BARAJAS", subType: "AIRPORT" } },
  },
  meta: {
    currency: "EUR",
    defaults: { departureDate: "2020-07-24,2021-01-19", duration: "1,15", nonStop: false, oneWay: false, viewBy: "DESTINATION" },
    links: { self: "https://test.api.amadeus.com/v1/shopping/flight-destinations?origin=MAD" },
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
    expect(`${SDK_ENDPOINTS[0]?.method} ${SDK_ENDPOINTS[0]?.path}`).toBe("GET /shopping/flight-destinations");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getFlightDestinations");
  });

  test("MCP_TOOLS covers the OpenAPI operation with a schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool).toBeDefined();
    expect(`${tool?.method} ${tool?.path}`).toBe("GET /shopping/flight-destinations");
    expect(tool?.operationId).toBe("getFlightDestinations");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description ?? "").length).toBeGreaterThan(0);
    expect(findTool("get_flight_destinations")?.operationId).toBe("getFlightDestinations");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("FlightInspirationSearchClient", () => {
  test("getFlightDestinations sends every query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DESTINATIONS)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getFlightDestinations({
      origin: "MAD",
      departureDate: "2020-07-24,2021-01-19",
      oneWay: false,
      duration: "2,8",
      nonStop: true,
      maxPrice: 500,
      viewBy: "DURATION",
    });

    expect(result.meta?.currency).toBe("EUR");
    expect(result.data?.[0]?.destination).toBe("ALC");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/shopping/flight-destinations");
    expect(url.searchParams.get("origin")).toBe("MAD");
    expect(url.searchParams.get("departureDate")).toBe("2020-07-24,2021-01-19");
    expect(url.searchParams.get("oneWay")).toBe("false");
    expect(url.searchParams.get("duration")).toBe("2,8");
    expect(url.searchParams.get("nonStop")).toBe("true");
    expect(url.searchParams.get("maxPrice")).toBe("500");
    expect(url.searchParams.get("viewBy")).toBe("DURATION");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getFlightDestinations omits unset optional parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DESTINATIONS)]);
    const client = new FlightInspirationSearchClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.getFlightDestinations({ origin: "PAR" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/shopping/flight-destinations");
    expect(url.searchParams.get("origin")).toBe("PAR");
    expect(url.searchParams.has("departureDate")).toBe(false);
    expect(url.searchParams.has("oneWay")).toBe(false);
    expect(url.searchParams.has("duration")).toBe(false);
    expect(url.searchParams.has("nonStop")).toBe(false);
    expect(url.searchParams.has("maxPrice")).toBe(false);
    expect(url.searchParams.has("viewBy")).toBe(false);
  });

  test("getFlightDestinations validates the OpenAPI parameter constraints", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DESTINATIONS)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getFlightDestinations({ origin: "" })).rejects.toThrow("origin is required");
    await expect(client.getFlightDestinations({ origin: "mad" })).rejects.toThrow(
      "origin must be a 3-letter uppercase IATA code"
    );
    await expect(client.getFlightDestinations({ origin: "MAD", departureDate: "2020-07" })).rejects.toThrow(
      "departureDate must be YYYY-MM-DD or YYYY-MM-DD,YYYY-MM-DD"
    );
    await expect(client.getFlightDestinations({ origin: "MAD", duration: "16" })).rejects.toThrow(
      "duration bounds must be between 1 and 15 days"
    );
    await expect(client.getFlightDestinations({ origin: "MAD", duration: "2,8", oneWay: true })).rejects.toThrow(
      "duration must not be set when oneWay is true"
    );
    await expect(client.getFlightDestinations({ origin: "MAD", maxPrice: -1 })).rejects.toThrow(
      "maxPrice must be a positive integer without decimals"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("getFlightDestinations surfaces the documented 400 error payload", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 425, status: 400, title: "INVALID DATE" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getFlightDestinations({ origin: "MAD" });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect((apiError.body as { errors: { title: string }[] }).errors[0]?.title).toBe("INVALID DATE");
    }
    expect(mock.calls.length).toBe(1);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_DESTINATIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getFlightDestinations({ origin: "MAD" });

    expect(result.data?.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_DESTINATIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getFlightDestinations({ origin: "MAD" });

    expect(result.meta?.defaults?.viewBy).toBe("DESTINATION");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getFlightDestinations({ origin: "MAD" })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getFlightDestinations({ origin: "MAD" })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DESTINATIONS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getFlightDestinations({ origin: "MAD" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DESTINATIONS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getFlightDestinations({ origin: "MAD" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handler", () => {
  test("get_flight_destinations handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DESTINATIONS)]);
    const tool = createFlightDestinationsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ origin: "MAD", viewBy: "WEEK", nonStop: true });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.length).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("origin")).toBe("MAD");
    expect(url.searchParams.get("viewBy")).toBe("WEEK");
    expect(url.searchParams.get("nonStop")).toBe("true");
  });

  test("FlightDestinationsInput rejects invalid and unknown input", () => {
    expect(FlightDestinationsInput.safeParse({ origin: "MAD" }).success).toBe(true);
    expect(FlightDestinationsInput.safeParse({ origin: "madrid" }).success).toBe(false);
    expect(FlightDestinationsInput.safeParse({}).success).toBe(false);
    expect(FlightDestinationsInput.safeParse({ origin: "MAD", viewBy: "PARTIAL" }).success).toBe(false);
    expect(FlightDestinationsInput.safeParse({ origin: "MAD", maxPrice: 1.5 }).success).toBe(false);
    expect(FlightDestinationsInput.safeParse({ origin: "MAD", unexpected: true }).success).toBe(false);
  });
});
