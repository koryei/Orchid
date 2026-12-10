import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FlightOrderManagementClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  FlightOrderIdInput,
  MCP_TOOLS,
  createCancelFlightOrderTool,
  createGetFlightOrderTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_ORDER = {
  data: {
    type: "flight-order",
    id: "MlpZVkFMfFdBVFNPTnwyMDE1LTExLTAy",
    queuingOfficeId: "NCE1A0950",
    associatedRecords: [
      { creationDate: "2018-07-13T20:17:00", flightOfferId: "1", originSystemCode: "1A", reference: "2ZYVAL" },
    ],
    travelers: [{ id: "1", name: { firstName: "STEPHANE", lastName: "MARTIN" } }],
    ticketingAgreement: { dateTime: "2018-08-21T10:15:00.000", option: "DELAY_TO_CANCEL" },
  },
  dictionaries: {
    locations: { MAD: { cityCode: "MAD", countryCode: "ES" }, ORY: { cityCode: "PAR", countryCode: "FR" } },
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

function emptyResponse(status = 204): Response {
  return new Response(null, { status });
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
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(keys).toEqual([
      "DELETE /booking/flight-orders/{flight-orderId}",
      "GET /booking/flight-orders/{flight-orderId}",
    ]);
    expect(SDK_ENDPOINTS.find((e) => e.method === "GET")?.operationId).toBe("getFlightOrder");
    expect(SDK_ENDPOINTS.find((e) => e.method === "DELETE")?.operationId).toBe("cancelFlightOrder");
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length > 0).toBe(true);
      expect(tool.path).toBe("/booking/flight-orders/{flight-orderId}");
    }
    expect(findTool("get_flight_order")?.operationId).toBe("getFlightOrder");
    expect(findTool("cancel_flight_order")?.operationId).toBe("cancelFlightOrder");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("FlightOrderManagementClient", () => {
  test("getFlightOrder encodes the path parameter and sends auth headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ORDER)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const orderId = "eJzTd9f3s4gKC/MEAAt8Ans=";
    const result = await client.getFlightOrder({ flightOrderId: orderId });

    expect(result.data.id).toBe("MlpZVkFMfFdBVFNPTnwyMDE1LTExLTAy");
    expect(result.dictionaries?.locations?.MAD?.countryCode).toBe("ES");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe(`/v1/booking/flight-orders/${encodeURIComponent(orderId)}`);
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("cancelFlightOrder issues a DELETE and resolves on 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = new FlightOrderManagementClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.cancelFlightOrder({ flightOrderId: "ORDER-1" });

    const call = mock.calls[0];
    expect(call?.method).toBe("DELETE");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v1/booking/flight-orders/ORDER-1");
  });

  test("rejects path traversal in the flight order id", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ORDER)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getFlightOrder({ flightOrderId: "../../admin" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_ORDER),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getFlightOrder({ flightOrderId: "ORDER-1" });

    expect(result.data.type).toBe("flight-order");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse(SAMPLE_ORDER),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getFlightOrder({ flightOrderId: "ORDER-1" });

    expect(result.data.id).toBe("MlpZVkFMfFdBVFNPTnwyMDE1LTExLTAy");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ code: 1797, status: 404, title: "NOT FOUND" }] }, 404, )]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getFlightOrder({ flightOrderId: "UNKNOWN" });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(404);
      const body = apiError.body as { errors: Array<{ title: string }> };
      expect(body.errors[0]?.title).toBe("NOT FOUND");
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getFlightOrder({ flightOrderId: "ORDER-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getFlightOrder({ flightOrderId: "ORDER-1" })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ORDER)]);
    const injected = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.getFlightOrder({ flightOrderId: "ORDER-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const unsafe = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });
    await expect(unsafe.getFlightOrder({ flightOrderId: "ORDER-1" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_flight_order handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_ORDER)]);
    const tool = createGetFlightOrderTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ flightOrderId: "ORDER-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data.type).toBe("flight-order");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/booking/flight-orders/ORDER-1");
  });

  test("cancel_flight_order handler performs the DELETE and reports the order id", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tool = createCancelFlightOrderTool({ fetch: mock.fetch });
    const result = await tool.handler({ flightOrderId: "ORDER-2" });

    expect(result).toEqual({ cancelled: true, flightOrderId: "ORDER-2" });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("schema rejects invalid and unknown input", () => {
    expect(FlightOrderIdInput.safeParse({ flightOrderId: "ORDER<1>" }).success).toBe(false);
    expect(FlightOrderIdInput.safeParse({ flightOrderId: "" }).success).toBe(false);
    expect(FlightOrderIdInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(FlightOrderIdInput.safeParse({ flightOrderId: "ORDER-1" }).success).toBe(true);
  });
});
