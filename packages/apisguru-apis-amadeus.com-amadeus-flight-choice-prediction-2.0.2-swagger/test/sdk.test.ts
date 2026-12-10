import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FlightChoicePredictionClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  PredictFlightChoiceInput,
  createPredictFlightChoiceTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
}

const SAMPLE_OFFER = {
  type: "flight-offer",
  id: "1",
  source: "GDS",
  instantTicketingRequired: false,
  oneWay: false,
  numberOfBookableSeats: 9,
  lastTicketingDate: "2020-03-01",
  itineraries: [
    {
      duration: "PT18H30M",
      segments: [
        {
          id: "40",
          carrierCode: "KL",
          number: "2410",
          duration: "PT11H15M",
          departure: { iataCode: "GIG", terminal: "2", at: "2020-03-01T21:05:00" },
          arrival: { iataCode: "CDG", terminal: "2E", at: "2020-03-02T12:20:00" },
        },
      ],
    },
  ],
  price: { base: "8314.00", currency: "USD", total: "8514.04", grandTotal: "8514.04" },
  validatingAirlineCodes: ["AF"],
  choiceProbability: "0.42",
};

const SAMPLE_REQUEST = {
  data: [
    { ...SAMPLE_OFFER, choiceProbability: undefined },
    { ...SAMPLE_OFFER, id: "2", choiceProbability: undefined },
  ],
  meta: { count: 2 },
};

const SAMPLE_REPLY = {
  data: [
    { ...SAMPLE_OFFER, choiceProbability: "0.42" },
    { ...SAMPLE_OFFER, id: "2", choiceProbability: "0.11" },
  ],
  meta: { count: 2 },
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ errors: [{ status: 500 }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /shopping/flight-offers/prediction",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getFlightChoicePredict");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(`${tool?.method} ${tool?.path}`).toBe("POST /shopping/flight-offers/prediction");
    expect(tool?.operationId).toBe("getFlightChoicePredict");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description ?? "").length).toBeGreaterThan(0);
    expect(findTool("predict_flight_choice")?.operationId).toBe("getFlightChoicePredict");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("FlightChoicePredictionClient", () => {
  test("predictFlightChoice posts the body with the override header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPLY)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.predictFlightChoice({ body: SAMPLE_REQUEST });

    expect(result.data.length).toBe(2);
    expect(result.data[0]?.choiceProbability).toBe("0.42");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v2/shopping/flight-offers/prediction");
    expect(url.search).toBe("");
    expect(call?.headers["x-http-method-override"]).toBe("GET");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
    expect(call?.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}").data.length).toBe(2);
  });

  test("predictFlightChoice honours a custom method override and base URL", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPLY)]);
    const client = new FlightChoicePredictionClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/v2",
    });
    await client.predictFlightChoice({ body: SAMPLE_REQUEST, methodOverride: "post" });

    const call = mock.calls[0];
    expect(call?.headers["x-http-method-override"]).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/v2/shopping/flight-offers/prediction");
  });

  test("predictFlightChoice validates the body and the override header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPLY)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.predictFlightChoice({ body: undefined as unknown as object })).rejects.toThrow(
      "body is required"
    );
    await expect(
      client.predictFlightChoice({ body: SAMPLE_REQUEST, methodOverride: "GE T" })
    ).rejects.toThrow("methodOverride must contain letters only");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_REPLY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.predictFlightChoice({ body: SAMPLE_REQUEST });

    expect(result.meta?.count).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_REPLY),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.predictFlightChoice({ body: SAMPLE_REQUEST });

    expect(result.data.length).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 32171, status: 400, title: "MANDATORY DATA MISSING" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.predictFlightChoice({ body: SAMPLE_REQUEST });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect((apiError.body as { errors: Array<{ code: number }> }).errors[0]?.code).toBe(32171);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.predictFlightChoice({ body: SAMPLE_REQUEST })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.predictFlightChoice({ body: SAMPLE_REQUEST })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPLY)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.predictFlightChoice({ body: SAMPLE_REQUEST })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPLY)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.predictFlightChoice({ body: SAMPLE_REQUEST })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("predict_flight_choice handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_REPLY)]);
    const tool = createPredictFlightChoiceTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ body: SAMPLE_REQUEST, methodOverride: "GET" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data[0]?.choiceProbability).toBe("0.42");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/v2/shopping/flight-offers/prediction");
    expect(call?.headers["x-http-method-override"]).toBe("GET");
  });

  test("schemas reject invalid and unknown input", () => {
    expect(PredictFlightChoiceInput.safeParse({ body: { data: [] } }).success).toBe(false);
    expect(PredictFlightChoiceInput.safeParse({}).success).toBe(false);
    expect(PredictFlightChoiceInput.safeParse({ body: SAMPLE_REQUEST, unexpected: true }).success).toBe(false);
    expect(PredictFlightChoiceInput.safeParse({ body: SAMPLE_REQUEST, methodOverride: "GE T" }).success).toBe(
      false
    );
    expect(
      PredictFlightChoiceInput.safeParse({ body: { data: [{ ...SAMPLE_OFFER, source: "UNKNOWN" }] } }).success
    ).toBe(false);
    expect(PredictFlightChoiceInput.safeParse({ body: SAMPLE_REQUEST }).success).toBe(true);
  });
});
