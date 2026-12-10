import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FlightStatusClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetFlightsStatusInput,
  MCP_TOOLS,
  createGetFlightsStatusTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_FLIGHTS = {
  data: [
    {
      flightDesignator: { carrierCode: "TP", flightNumber: 487 },
      flightPoints: [
        { departure: { timings: [{ qualifier: "STD", value: "2023-08-01T18:10+02:00" }] }, iataCode: "NCE" },
        { arrival: { timings: [{ qualifier: "STA", value: "2023-08-01T19:45+01:00" }] }, iataCode: "LIS" },
      ],
      legs: [
        {
          aircraftEquipment: { aircraftType: "E90" },
          boardPointIataCode: "NCE",
          offPointIataCode: "LIS",
          scheduledLegDuration: "PT2H35M",
        },
      ],
      scheduledDepartureDate: "2023-08-01",
      segments: [
        {
          boardPointIataCode: "NCE",
          offPointIataCode: "LIS",
          partnership: { operatingFlight: { carrierCode: "A3", flightNumber: 1748 } },
          scheduledSegmentDuration: "PT2H35M",
        },
      ],
      type: "DatedFlight",
    },
  ],
  meta: {
    count: 1,
    links: {
      self: "https://test.api.amadeus.com/v2/schedule/flights?carrierCode=TP&flightNumber=487&scheduledDepartureDate=2023-08-01",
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
    expect(SDK_ENDPOINTS[0]?.path).toBe("/schedule/flights");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getFlightsStatus");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/schedule/flights");
    expect(tool?.operationId).toBe("getFlightsStatus");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description.length ?? 0) > 0).toBe(true);
    expect(findTool("get_flights_status")?.operationId).toBe("getFlightsStatus");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("FlightStatusClient", () => {
  test("getFlightsStatus sends every query parameter and auth headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_FLIGHTS)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getFlightsStatus({
      carrierCode: "TP",
      flightNumber: "487",
      scheduledDepartureDate: "2023-08-01",
      operationalSuffix: "A",
    });

    expect(result.meta?.count).toBe(1);
    expect(result.data[0]?.flightDesignator?.carrierCode).toBe("TP");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v2/schedule/flights");
    expect(url.searchParams.get("carrierCode")).toBe("TP");
    expect(url.searchParams.get("flightNumber")).toBe("487");
    expect(url.searchParams.get("scheduledDepartureDate")).toBe("2023-08-01");
    expect(url.searchParams.get("operationalSuffix")).toBe("A");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getFlightsStatus omits operationalSuffix when unset", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_FLIGHTS)]);
    const client = new FlightStatusClient({ fetch: mock.fetch, baseUrl: "https://example.test/v2" });
    await client.getFlightsStatus({
      carrierCode: "TP",
      flightNumber: "487",
      scheduledDepartureDate: "2023-08-01",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/schedule/flights");
    expect(url.searchParams.has("operationalSuffix")).toBe(false);
  });

  test("getFlightsStatus rejects invalid search criteria before any request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_FLIGHTS)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getFlightsStatus({ carrierCode: "T", flightNumber: "487", scheduledDepartureDate: "2023-08-01" })
    ).rejects.toThrow("carrierCode must be a 2 to 3-character IATA carrier code");
    await expect(
      client.getFlightsStatus({ carrierCode: "TP", flightNumber: "12345", scheduledDepartureDate: "2023-08-01" })
    ).rejects.toThrow("flightNumber must be 1 to 4 digits");
    await expect(
      client.getFlightsStatus({ carrierCode: "TP", flightNumber: "487", scheduledDepartureDate: "01/08/2023" })
    ).rejects.toThrow("scheduledDepartureDate must use the YYYY-MM-DD format");
    await expect(
      client.getFlightsStatus({
        carrierCode: "TP",
        flightNumber: "487",
        scheduledDepartureDate: "2023-08-01",
        operationalSuffix: "AB",
      })
    ).rejects.toThrow("operationalSuffix must be a single letter");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_FLIGHTS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getFlightsStatus({
      carrierCode: "TP",
      flightNumber: "487",
      scheduledDepartureDate: "2023-08-01",
    });

    expect(result.data.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_FLIGHTS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getFlightsStatus({
      carrierCode: "TP",
      flightNumber: "487",
      scheduledDepartureDate: "2023-08-01",
    });

    expect(result.meta?.count).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse(
        { errors: [{ code: 32171, detail: "missing parameter", status: 400, title: "MANDATORY DATA MISSING" }] },
        400
      ),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getFlightsStatus({
        carrierCode: "TP",
        flightNumber: "487",
        scheduledDepartureDate: "2023-08-01",
      });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect((apiError.body as { errors: { title: string }[] }).errors[0]?.title).toBe(
        "MANDATORY DATA MISSING"
      );
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains truncated JSON", async () => {
    const mock = makeFetch([rawResponse('{"data":[{"flightDesignator":')]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getFlightsStatus({ carrierCode: "TP", flightNumber: "487", scheduledDepartureDate: "2023-08-01" })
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
      client.getFlightsStatus({ carrierCode: "TP", flightNumber: "487", scheduledDepartureDate: "2023-08-01" })
    ).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_FLIGHTS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(
      client.getFlightsStatus({ carrierCode: "TP", flightNumber: "487", scheduledDepartureDate: "2023-08-01" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_FLIGHTS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.getFlightsStatus({ carrierCode: "TP", flightNumber: "487", scheduledDepartureDate: "2023-08-01" })
    ).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_flights_status handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_FLIGHTS)]);
    const tool = createGetFlightsStatusTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      carrierCode: "TP",
      flightNumber: "487",
      scheduledDepartureDate: "2023-08-01",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data[0]?.segments?.[0]?.partnership?.operatingFlight?.carrierCode).toBe("A3");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("carrierCode")).toBe("TP");
    expect(url.searchParams.get("flightNumber")).toBe("487");
  });

  test("schema rejects invalid and unknown input", () => {
    const valid = { carrierCode: "TP", flightNumber: "487", scheduledDepartureDate: "2023-08-01" };
    expect(GetFlightsStatusInput.safeParse(valid).success).toBe(true);
    expect(GetFlightsStatusInput.safeParse({ ...valid, carrierCode: "T" }).success).toBe(false);
    expect(GetFlightsStatusInput.safeParse({ ...valid, flightNumber: "abc" }).success).toBe(false);
    expect(GetFlightsStatusInput.safeParse({ ...valid, scheduledDepartureDate: "2023-8-1" }).success).toBe(false);
    expect(GetFlightsStatusInput.safeParse({ ...valid, operationalSuffix: "AB" }).success).toBe(false);
    expect(GetFlightsStatusInput.safeParse({ ...valid, unexpected: true }).success).toBe(false);
    expect(GetFlightsStatusInput.safeParse({ carrierCode: "TP" }).success).toBe(false);
  });
});
