import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TripPurposePredictionClient,
  createClient,
} from "../src/client.js";
import {
  GetTripPurposePredictionInput,
  MCP_TOOLS,
  createGetTripPurposePredictionTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_PREDICTION = {
  data: {
    id: "NYCMAD20231201",
    probability: "0.9995216",
    result: "LEISURE",
    subType: "trip-purpose",
    type: "prediction",
  },
  meta: {
    defaults: { searchDate: "2023-01-12" },
    links: {
      self: "https://test.api.amadeus.com/v1/travel/predictions/trip-purpose?originLocationCode=NYC&destinationLocationCode=MAD&departureDate=2023-12-01&returnDate=2023-12-12&searchDate=2023-01-12",
    },
  },
};

const SAMPLE_ERROR = {
  errors: [
    {
      code: 477,
      detail: "invalid query parameter format",
      source: { example: "CDG", parameter: "airport" },
      status: 400,
      title: "INVALID FORMAT",
    },
  ],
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

const VALID_PARAMS = {
  originLocationCode: "NYC",
  destinationLocationCode: "MAD",
  departureDate: "2023-12-01",
  returnDate: "2023-12-12",
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/travel/predictions/trip-purpose");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getTripPurposePrediction");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/travel/predictions/trip-purpose");
    expect(tool?.operationId).toBe("getTripPurposePrediction");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description.length ?? 0) > 0).toBe(true);
    expect(findTool("get_trip_purpose_prediction")?.operationId).toBe("getTripPurposePrediction");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("TripPurposePredictionClient", () => {
  test("getTripPurposePrediction sends every query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getTripPurposePrediction({ ...VALID_PARAMS, searchDate: "2023-01-12" });

    expect(result.data?.result).toBe("LEISURE");
    expect(result.data?.probability).toBe("0.9995216");
    expect(result.meta?.defaults?.searchDate).toBe("2023-01-12");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/travel/predictions/trip-purpose");
    expect(url.searchParams.get("originLocationCode")).toBe("NYC");
    expect(url.searchParams.get("destinationLocationCode")).toBe("MAD");
    expect(url.searchParams.get("departureDate")).toBe("2023-12-01");
    expect(url.searchParams.get("returnDate")).toBe("2023-12-12");
    expect(url.searchParams.get("searchDate")).toBe("2023-01-12");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getTripPurposePrediction omits an unset searchDate", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = new TripPurposePredictionClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/v1",
    });
    await client.getTripPurposePrediction(VALID_PARAMS);

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/travel/predictions/trip-purpose");
    expect(url.searchParams.has("searchDate")).toBe(false);
  });

  test("getTripPurposePrediction validates IATA codes and dates", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getTripPurposePrediction({ ...VALID_PARAMS, originLocationCode: "" })
    ).rejects.toThrow("originLocationCode is required");
    await expect(
      client.getTripPurposePrediction({ ...VALID_PARAMS, destinationLocationCode: "ma" })
    ).rejects.toThrow("destinationLocationCode must be a 3-letter uppercase IATA code");
    await expect(
      client.getTripPurposePrediction({ ...VALID_PARAMS, departureDate: "01/12/2023" })
    ).rejects.toThrow("departureDate must use the ISO 8601 YYYY-MM-DD format");
    await expect(
      client.getTripPurposePrediction({ ...VALID_PARAMS, returnDate: "" })
    ).rejects.toThrow("returnDate is required");
    await expect(
      client.getTripPurposePrediction({ ...VALID_PARAMS, searchDate: "yesterday" })
    ).rejects.toThrow("searchDate must use the ISO 8601 YYYY-MM-DD format");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, {
        "Retry-After": "0",
      }),
      jsonResponse(SAMPLE_PREDICTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getTripPurposePrediction(VALID_PARAMS);

    expect(result.data?.subType).toBe("trip-purpose");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_PREDICTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getTripPurposePrediction(VALID_PARAMS);

    expect(result.data?.type).toBe("prediction");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ERROR, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getTripPurposePrediction(VALID_PARAMS);
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      const body = apiError.body as typeof SAMPLE_ERROR;
      expect(body.errors[0]?.code).toBe(477);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getTripPurposePrediction(VALID_PARAMS)).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getTripPurposePrediction(VALID_PARAMS)).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection and unsafe base URLs", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const injected = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.getTripPurposePrediction(VALID_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const unsafe = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });
    await expect(unsafe.getTripPurposePrediction(VALID_PARAMS)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handler", () => {
  test("get_trip_purpose_prediction handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const tool = createGetTripPurposePredictionTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ ...VALID_PARAMS, searchDate: "2023-01-12" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.result).toBe("LEISURE");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/travel/predictions/trip-purpose");
    expect(url.searchParams.get("originLocationCode")).toBe("NYC");
    expect(url.searchParams.get("searchDate")).toBe("2023-01-12");
  });

  test("schema rejects invalid and unknown input", () => {
    expect(GetTripPurposePredictionInput.safeParse(VALID_PARAMS).success).toBe(true);
    expect(
      GetTripPurposePredictionInput.safeParse({ ...VALID_PARAMS, originLocationCode: "NY" }).success
    ).toBe(false);
    expect(
      GetTripPurposePredictionInput.safeParse({ ...VALID_PARAMS, departureDate: "2023-12-1" }).success
    ).toBe(false);
    expect(
      GetTripPurposePredictionInput.safeParse({ ...VALID_PARAMS, unexpected: true }).success
    ).toBe(false);
  });
});
