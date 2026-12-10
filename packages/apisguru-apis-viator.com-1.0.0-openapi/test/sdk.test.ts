import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ViatorClient,
  createClient,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SPEC_OPERATIONS = 28;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(SPEC_OPERATIONS);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(SPEC_OPERATIONS);
    expect(keys).toContain("GET /bookings/{booking-reference}/cancel-quote");
    expect(keys).toContain("POST /bookings/{booking-reference}/cancel");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ViatorClient", () => {
  test("sends the exp-api-key header and Accept-Language for GET /taxonomy/destinations", async () => {
    const payload = { data: [{ destinationId: 684, destinationName: "Las Vegas" }], success: true };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ViatorClient({ fetch, apiKey: "secret-key", acceptLanguage: "en-US" });
    const result = await client.taxonomyDestinations();
    expect(result.success).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://viatorapi.viator.com/service/taxonomy/destinations");
    expect(calls[0]?.headers.get("exp-api-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en-US");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serializes query parameters for GET /product", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { code: "5010SYDNEY" }, success: true }));
    const client = createClient({ fetch, legacyApiKey: "legacy" });
    await client.product({ code: "5010SYDNEY", currencyCode: "USD", showUnavailable: false });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/service/product");
    expect(url.searchParams.get("code")).toBe("5010SYDNEY");
    expect(url.searchParams.get("currencyCode")).toBe("USD");
    expect(url.searchParams.get("showUnavailable")).toBe("false");
    expect(url.searchParams.get("apiKey")).toBe("legacy");
  });

  test("posts a JSON body to POST /search/products", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [], success: true }));
    const client = new ViatorClient({ fetch });
    const body: JsonObject = { destId: 684, topX: "1-3", sortOrder: "TOP_SELLERS" };
    await client.searchProducts(body);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("substitutes and encodes the booking-reference path parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ bookingId: "BR-580669678", status: "CANCELLABLE", refundDetails: { refundPercentage: 100 } })
    );
    const client = new ViatorClient({ fetch });
    const quote = await client.cancelBookingQuote("BR-580669678");
    expect(quote.status).toBe("CANCELLABLE");
    expect(calls[0]?.url).toBe("https://viatorapi.viator.com/service/bookings/BR-580669678/cancel-quote");

    await client.cancelBooking("BR-580669678", { reasonCode: "Customer_Service.Weather" });
    expect(calls[1]?.url).toBe("https://viatorapi.viator.com/service/bookings/BR-580669678/cancel");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ reasonCode: "Customer_Service.Weather" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorMessage: "slow down" }, 429, { "Retry-After": "0" }) : json({ allGood: true })
    );
    const client = new ViatorClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.healthCheck()).resolves.toEqual({ allGood: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorMessage: ["unavailable"] }, 503));
    const client = new ViatorClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.taxonomyDestinations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorMessage: ["unavailable"] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorMessage: ["bad key"] }, 401));
    const client = new ViatorClient({ fetch, maxRetries: 3 });
    await expect(client.healthCheck()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ViatorClient({ fetch, maxRetries: 0 });
    await expect(client.healthCheck()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ViatorClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.healthCheck({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new ViatorClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/health/check")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SPEC_OPERATIONS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("taxonomy_destinations handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: [], success: true }));
    const tools = createMcpTools(new ViatorClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "taxonomy_destinations");
    if (!tool) {
      throw new Error("taxonomy_destinations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"data":[],"success":true}');
  });

  test("cancel_booking handler forwards the reason code and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ bookingId: "BR-1", status: "ACCEPTED" }));
    const server = createMcpServer(new ViatorClient({ fetch }));
    const invalid = await server.callTool("cancel_booking", { bookingReference: "BR-1" });
    expect(invalid.isError).toBe(true);
    const result = await server.callTool("cancel_booking", {
      bookingReference: "BR-1",
      reasonCode: "Customer_Service.Weather",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://viatorapi.viator.com/service/bookings/BR-1/cancel");
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ errorMessage: ["bad key"] }, 401));
    const server = createMcpServer(new ViatorClient({ fetch }));
    const failure = await server.callTool("product", { code: "5010SYDNEY" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ViatorClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS);
  });
});
