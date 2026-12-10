import { describe, expect, test } from "bun:test";
import {
  AirlineCodeLookupClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetAirlinesInput,
  MCP_TOOLS,
  createGetAirlinesTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_AIRLINES = {
  data: [
    {
      businessName: "BRITISH AIRWAYS",
      commonName: "BRITISH A/W",
      iataCode: "BA",
      icaoCode: "BAW",
      type: "airline",
    },
    {
      businessName: "SOUTHWEST AIRLINES TEXAS",
      commonName: "SW AIRLINES",
      iataCode: "WN",
      icaoCode: "SWA",
      type: "airline",
    },
  ],
  meta: {
    count: 2,
    links: { self: "https://test.api.amadeus.com/v1/reference-data/airlines?airlineCodes=BA" },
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
    expect(SDK_ENDPOINTS[0]?.path).toBe("/reference-data/airlines");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("getairlines");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/reference-data/airlines");
    expect(tool?.operationId).toBe("getairlines");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description.length ?? 0) > 0).toBe(true);
    expect(findTool("get_airlines")?.operationId).toBe("getairlines");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("AirlineCodeLookupClient", () => {
  test("getAirlines sends airlineCodes and auth headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AIRLINES)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getAirlines({ airlineCodes: "BA,WN" });

    expect(result.meta?.count).toBe(2);
    expect(result.data[0]?.iataCode).toBe("BA");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/reference-data/airlines");
    expect(url.searchParams.get("airlineCodes")).toBe("BA,WN");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getAirlines omits airlineCodes when unset", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AIRLINES)]);
    const client = new AirlineCodeLookupClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.getAirlines();

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/airlines");
    expect(url.searchParams.has("airlineCodes")).toBe(false);
  });

  test("getAirlines rejects unsafe airlineCodes", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AIRLINES)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getAirlines({ airlineCodes: "BA<script>" })).rejects.toThrow(
      "airlineCodes contains unsupported characters"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_AIRLINES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAirlines({ airlineCodes: "BA" });

    expect(result.data.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_AIRLINES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAirlines();

    expect(result.meta?.count).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 572, status: 400, title: "INVALID OPTION" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getAirlines({ airlineCodes: "ZZ" });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAirlines()).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getAirlines()).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AIRLINES)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getAirlines()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AIRLINES)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getAirlines()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_airlines handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AIRLINES)]);
    const tool = createGetAirlinesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ airlineCodes: "BA" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data[1]?.icaoCode).toBe("SWA");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("airlineCodes")).toBe("BA");
  });

  test("schema rejects invalid and unknown input", () => {
    expect(GetAirlinesInput.safeParse({ airlineCodes: "BA<" }).success).toBe(false);
    expect(GetAirlinesInput.safeParse({ airlineCodes: "" }).success).toBe(false);
    expect(GetAirlinesInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(GetAirlinesInput.safeParse({}).success).toBe(true);
  });
});
