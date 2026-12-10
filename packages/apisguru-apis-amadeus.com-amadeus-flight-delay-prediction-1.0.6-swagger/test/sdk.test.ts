import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FlightDelayPredictionClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  FlightDelayPredictionInput,
  MCP_TOOLS,
  createFlightDelayPredictionTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_PREDICTION = {
  data: [
    {
      id: "TK1816NCEIST20200801",
      probability: "0.13336977",
      result: "LESS_THAN_30_MINUTES",
      subType: "flight-delay",
      type: "prediction",
    },
    {
      id: "TK1816NCEIST20200801",
      probability: "0.42023364",
      result: "BETWEEN_30_AND_60_MINUTES",
      subType: "flight-delay",
      type: "prediction",
    },
    {
      id: "TK1816NCEIST20200801",
      probability: "0.34671372",
      result: "BETWEEN_60_AND_120_MINUTES",
      subType: "flight-delay",
      type: "prediction",
    },
    {
      id: "TK1816NCEIST20200801",
      probability: "0.09968289",
      result: "OVER_120_MINUTES_OR_CANCELLED",
      subType: "flight-delay",
      type: "prediction",
    },
  ],
  meta: {
    count: 4,
    links: {
      self: "https://test.api.amadeus.com/v1/travel/predictions/flight-delay?originLocationCode=NCE",
    },
  },
};

const VALID_PARAMS = {
  originLocationCode: "NCE",
  destinationLocationCode: "IST",
  departureDate: "2020-08-01",
  departureTime: "18:20:00",
  arrivalDate: "2020-08-01",
  arrivalTime: "22:15:00",
  aircraftCode: "321",
  carrierCode: "TK",
  flightNumber: "1816",
  duration: "PT31H10M",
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
      "GET /travel/predictions/flight-delay",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getFlightDelayPrediction");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("GET");
      expect(tool.path).toBe("/travel/predictions/flight-delay");
      expect(tool.operationId).toBe("getFlightDelayPrediction");
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("get_flight_delay_prediction")?.operationId).toBe("getFlightDelayPrediction");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("FlightDelayPredictionClient", () => {
  test("getFlightDelayPrediction sends every query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getFlightDelayPrediction(VALID_PARAMS);

    expect(result.meta?.count).toBe(4);
    expect(result.data?.length).toBe(4);
    expect(result.data?.[0]?.result).toBe("LESS_THAN_30_MINUTES");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/travel/predictions/flight-delay");
    expect(url.searchParams.get("originLocationCode")).toBe("NCE");
    expect(url.searchParams.get("destinationLocationCode")).toBe("IST");
    expect(url.searchParams.get("departureDate")).toBe("2020-08-01");
    expect(url.searchParams.get("departureTime")).toBe("18:20:00");
    expect(url.searchParams.get("arrivalDate")).toBe("2020-08-01");
    expect(url.searchParams.get("arrivalTime")).toBe("22:15:00");
    expect(url.searchParams.get("aircraftCode")).toBe("321");
    expect(url.searchParams.get("carrierCode")).toBe("TK");
    expect(url.searchParams.get("flightNumber")).toBe("1816");
    expect(url.searchParams.get("duration")).toBe("PT31H10M");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getFlightDelayPrediction uses a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = new FlightDelayPredictionClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.getFlightDelayPrediction(VALID_PARAMS);

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/travel/predictions/flight-delay");
  });

  test("getFlightDelayPrediction validates every required parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, originLocationCode: "" })).rejects.toThrow(
      "originLocationCode is required"
    );
    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, destinationLocationCode: "ISTT" })).rejects.toThrow(
      "destinationLocationCode must be a 3 letter IATA code"
    );
    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, departureDate: "01-08-2020" })).rejects.toThrow(
      "departureDate must be YYYY-MM-DD"
    );
    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, departureTime: "18:20" })).rejects.toThrow(
      "departureTime must be HH:MM:SS"
    );
    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, arrivalDate: "" })).rejects.toThrow(
      "arrivalDate is required"
    );
    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, arrivalTime: "late" })).rejects.toThrow(
      "arrivalTime must be HH:MM:SS"
    );
    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, aircraftCode: "32" })).rejects.toThrow(
      "aircraftCode must be a 3 character alphanumeric IATA aircraft code"
    );
    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, carrierCode: "" })).rejects.toThrow(
      "carrierCode is required"
    );
    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, carrierCode: "TKY" })).rejects.toThrow(
      "carrierCode must be at most 2 characters"
    );
    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, flightNumber: "" })).rejects.toThrow(
      "flightNumber is required"
    );
    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, flightNumber: "12345" })).rejects.toThrow(
      "flightNumber must be at most 4 characters"
    );
    await expect(client.getFlightDelayPrediction({ ...VALID_PARAMS, duration: "31h" })).rejects.toThrow(
      "duration must be an ISO 8601 duration such as PT31H10M"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_PREDICTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getFlightDelayPrediction(VALID_PARAMS);

    expect(result.meta?.count).toBe(4);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_PREDICTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getFlightDelayPrediction(VALID_PARAMS);

    expect(result.data?.length).toBe(4);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 477, status: 400, title: "INVALID FORMAT" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getFlightDelayPrediction(VALID_PARAMS);
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      const body = apiError.body as { errors: Array<{ code: number }> };
      expect(body.errors[0]?.code).toBe(477);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getFlightDelayPrediction(VALID_PARAMS)).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getFlightDelayPrediction(VALID_PARAMS)).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getFlightDelayPrediction(VALID_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getFlightDelayPrediction(VALID_PARAMS)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_flight_delay_prediction handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const tool = createFlightDelayPredictionTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(VALID_PARAMS);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.[1]?.result).toBe("BETWEEN_30_AND_60_MINUTES");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/travel/predictions/flight-delay");
    expect(url.searchParams.get("flightNumber")).toBe("1816");
  });

  test("schema rejects invalid and unknown input", () => {
    expect(FlightDelayPredictionInput.safeParse({ ...VALID_PARAMS, originLocationCode: "N" }).success).toBe(false);
    expect(FlightDelayPredictionInput.safeParse({ ...VALID_PARAMS, departureDate: "2020/08/01" }).success).toBe(false);
    expect(FlightDelayPredictionInput.safeParse({ ...VALID_PARAMS, carrierCode: "TKY" }).success).toBe(false);
    expect(FlightDelayPredictionInput.safeParse({ ...VALID_PARAMS, duration: "31h" }).success).toBe(false);
    expect(FlightDelayPredictionInput.safeParse({ ...VALID_PARAMS, unexpected: true }).success).toBe(false);
    const { duration: _duration, ...missing } = VALID_PARAMS;
    expect(FlightDelayPredictionInput.safeParse(missing).success).toBe(false);
  });
});
