import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TripParserClient,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  PostTripParserInput,
  createPostTripParserTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
}

const SAMPLE_TRIP = {
  data: {
    products: [
      {
        air: {
          arrival: { localDateTime: "2021-06-17T00:00:00" },
          departure: { localDateTime: "2021-06-16T08:36:00" },
          marketing: { flightDesignator: { carrierCode: "CM", flightNumber: "644" } },
        },
      },
      {
        air: {
          arrival: { localDateTime: "2021-06-17T00:00:00" },
          departure: { localDateTime: "2021-06-16T11:21:00" },
          marketing: { flightDesignator: { carrierCode: "CM", flightNumber: "426" } },
        },
      },
    ],
    reference: "JUPDRM",
    stakeholders: [{ name: { firstName: "MIGUEL", lastName: "TORRES" } }],
  },
};

const SAMPLE_DOCUMENT = {
  metaData: { documentType: "PDF", encoding: "BASE_64" as const, name: "BOOKING_DOCUMENT" },
  payload: "UmVjZWl2ZWQ6IGZyb20gTVVDRVhNQlhDQVNQMTIuaWlzLmFtYWRldXMubmV0",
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
      body: typeof init?.body === "string" ? init.body : "",
    });
    return queue.shift() ?? jsonResponse({ errors: [{ status: 500 }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("POST");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/travel/trip-parser");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("PostTripParserRequest");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("POST");
    expect(tool?.path).toBe("/travel/trip-parser");
    expect(tool?.operationId).toBe("PostTripParserRequest");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description.length ?? 0) > 0).toBe(true);
    expect(findTool("post_trip_parser")?.operationId).toBe("PostTripParserRequest");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("TripParserClient", () => {
  test("postTripParser posts the document envelope with auth headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TRIP)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.postTripParser({ document: SAMPLE_DOCUMENT });

    expect(result.data.reference).toBe("JUPDRM");
    expect(result.data.products?.length).toBe(2);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v3/travel/trip-parser");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers["content-type"]).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(SAMPLE_DOCUMENT);
  });

  test("postTripParser honours a custom baseUrl", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TRIP)]);
    const client = new TripParserClient({ fetch: mock.fetch, baseUrl: "https://example.test/v3" });
    await client.postTripParser({ document: SAMPLE_DOCUMENT });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v3/travel/trip-parser");
  });

  test("postTripParser rejects an invalid document envelope without calling fetch", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TRIP)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.postTripParser({ document: { metaData: { encoding: "HEX" as "BASE_64" } } })
    ).rejects.toThrow("document.metaData.encoding must be BASE_64 or BASE_64_URL");
    await expect(
      client.postTripParser({ document: { payload: 42 as unknown as string } })
    ).rejects.toThrow("document.payload must be a string");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_TRIP),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.postTripParser({ document: SAMPLE_DOCUMENT });

    expect(result.data.reference).toBe("JUPDRM");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_TRIP),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.postTripParser({ document: SAMPLE_DOCUMENT });

    expect(result.data.stakeholders?.[0]?.name?.lastName).toBe("TORRES");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse(
        { errors: [{ code: 4926, detail: "Wrong file format", status: 400, title: "INVALD DATA RECEIVED" }] },
        400
      ),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.postTripParser({ document: SAMPLE_DOCUMENT });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
      expect((apiError.body as { errors?: Array<{ code?: number }> }).errors?.[0]?.code).toBe(4926);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.postTripParser({ document: SAMPLE_DOCUMENT })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.postTripParser({ document: SAMPLE_DOCUMENT })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TRIP)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.postTripParser({ document: SAMPLE_DOCUMENT })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TRIP)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.postTripParser({ document: SAMPLE_DOCUMENT })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("post_trip_parser handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_TRIP)]);
    const tool = createPostTripParserTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ document: SAMPLE_DOCUMENT });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data.products?.[0]?.air?.marketing?.flightDesignator?.flightNumber).toBe("644");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/travel/trip-parser");
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("schema rejects invalid and unknown input", () => {
    expect(PostTripParserInput.safeParse({ document: {} }).success).toBe(true);
    expect(PostTripParserInput.safeParse({ document: { metaData: { encoding: "HEX" } } }).success).toBe(false);
    expect(PostTripParserInput.safeParse({ document: { unexpected: true } }).success).toBe(false);
    expect(PostTripParserInput.safeParse({}).success).toBe(false);
    expect(PostTripParserInput.safeParse({ document: SAMPLE_DOCUMENT }).success).toBe(true);
  });
});
