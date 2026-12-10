import { describe, expect, test } from "bun:test";
import {
  AirportOnTimePerformanceClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type OnTimePredictionParams,
} from "../src/client.js";
import {
  MCP_TOOLS,
  OnTimePredictionInput,
  createAirportOnTimePredictionTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_PREDICTION = {
  data: {
    id: "JFK20231112",
    probability: "0.928",
    result: "0.84062016",
    subType: "on-time",
    type: "prediction",
  },
  meta: {
    links: {
      self: "https://test.api.amadeus.com/v1/airport/predictions/on-time?airportCode=JFK&date=2023-11-12",
    },
  },
};

const VALID_PARAMS: OnTimePredictionParams = { airportCode: "JFK", date: "2023-11-12" };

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
      "GET /airport/predictions/on-time",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getAirportOnTimePrediction");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("GET");
      expect(tool.path).toBe("/airport/predictions/on-time");
      expect(tool.operationId).toBe("getAirportOnTimePrediction");
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("get_airport_on_time_prediction")?.operationId).toBe("getAirportOnTimePrediction");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("AirportOnTimePerformanceClient", () => {
  test("getAirportOnTimePrediction sends every query parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getAirportOnTimePrediction(VALID_PARAMS);

    expect(result.data?.id).toBe("JFK20231112");
    expect(result.data?.probability).toBe("0.928");
    expect(result.data?.subType).toBe("on-time");
    expect(result.meta?.links?.self).toContain("airportCode=JFK");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/airport/predictions/on-time");
    expect(url.searchParams.get("airportCode")).toBe("JFK");
    expect(url.searchParams.get("date")).toBe("2023-11-12");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getAirportOnTimePrediction uses a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = new AirportOnTimePerformanceClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.getAirportOnTimePrediction(VALID_PARAMS);

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/airport/predictions/on-time");
    expect(url.searchParams.get("airportCode")).toBe("JFK");
  });

  test("getAirportOnTimePrediction validates every required parameter", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAirportOnTimePrediction({ ...VALID_PARAMS, airportCode: "" })).rejects.toThrow(
      "airportCode is required"
    );
    await expect(client.getAirportOnTimePrediction({ ...VALID_PARAMS, airportCode: "JF" })).rejects.toThrow(
      "airportCode must be a 3 letter IATA airport code"
    );
    await expect(client.getAirportOnTimePrediction({ ...VALID_PARAMS, airportCode: "jfk" })).rejects.toThrow(
      "airportCode must be a 3 letter IATA airport code"
    );
    await expect(client.getAirportOnTimePrediction({ ...VALID_PARAMS, date: "" })).rejects.toThrow(
      "date is required"
    );
    await expect(client.getAirportOnTimePrediction({ ...VALID_PARAMS, date: "12-11-2023" })).rejects.toThrow(
      "date must be an ISO 8601 date (YYYY-MM-DD)"
    );
    await expect(client.getAirportOnTimePrediction({ ...VALID_PARAMS, date: "2023-02-30" })).rejects.toThrow(
      "date must be a valid calendar date (YYYY-MM-DD)"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_PREDICTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAirportOnTimePrediction(VALID_PARAMS);

    expect(result.data?.result).toBe("0.84062016");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_PREDICTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAirportOnTimePrediction(VALID_PARAMS);

    expect(result.data?.type).toBe("prediction");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse(
        {
          errors: [
            {
              code: 477,
              detail: "invalid query parameter format",
              source: { example: "CDG", parameter: "airport" },
              status: 400,
              title: "INVALID FORMAT",
            },
          ],
        },
        400
      ),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getAirportOnTimePrediction(VALID_PARAMS);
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

  test("throws ApiError for a 500 response after exhausting retries", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 141, status: 500, title: "SYSTEM ERROR HAS OCCURRED" }] }, 500),
      jsonResponse({ errors: [{ code: 141, status: 500 }] }, 500),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });

    await expect(client.getAirportOnTimePrediction(VALID_PARAMS)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAirportOnTimePrediction(VALID_PARAMS)).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getAirportOnTimePrediction(VALID_PARAMS)).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getAirportOnTimePrediction(VALID_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getAirportOnTimePrediction(VALID_PARAMS)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_airport_on_time_prediction handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PREDICTION)]);
    const tool = createAirportOnTimePredictionTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(VALID_PARAMS);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.probability).toBe("0.928");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/airport/predictions/on-time");
    expect(url.searchParams.get("airportCode")).toBe("JFK");
    expect(url.searchParams.get("date")).toBe("2023-11-12");
  });

  test("schema rejects invalid and unknown input", () => {
    expect(OnTimePredictionInput.safeParse({ ...VALID_PARAMS, airportCode: "J" }).success).toBe(false);
    expect(OnTimePredictionInput.safeParse({ ...VALID_PARAMS, airportCode: "jfk" }).success).toBe(false);
    expect(OnTimePredictionInput.safeParse({ ...VALID_PARAMS, date: "2023/11/12" }).success).toBe(false);
    expect(OnTimePredictionInput.safeParse({ ...VALID_PARAMS, unexpected: true }).success).toBe(false);
    const { date: _date, ...missing } = VALID_PARAMS;
    expect(OnTimePredictionInput.safeParse(missing).success).toBe(false);
    expect(OnTimePredictionInput.safeParse(VALID_PARAMS).success).toBe(true);
  });
});
