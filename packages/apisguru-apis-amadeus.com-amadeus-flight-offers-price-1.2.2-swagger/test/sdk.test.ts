import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FlightOffersPricingResponse,
  type FetchLike,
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
    headers: { "Content-Type": "application/vnd.amadeus+json", ...headers },
  });
}

const sampleResponse: FlightOffersPricingResponse = {
  data: {
    type: "flight-offers-pricing",
    flightOffers: [
      {
        id: "1",
        type: "flight-offer",
        price: { base: "2568.00", currency: "USD", grandTotal: "2778.98", total: "2778.98" },
        validatingAirlineCodes: ["AT"],
      },
    ],
  },
  dictionaries: {
    locations: { CMN: { cityCode: "CAS", countryCode: "MA" } },
    carriers: { AT: "ROYAL AIR MAROC" },
  },
  warnings: [
    {
      code: 32171,
      detail: "Mandatory data missing",
      source: { parameter: "travelers" },
      status: 200,
      title: "MANDATORY DATA MISSING",
    },
  ],
};

const pricingBody = {
  type: "flight-offers-pricing",
  flightOffers: [{ id: "1", type: "flight-offer" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /shopping/flight-offers/pricing",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("quoteAirOffers posts the body and forwards include/forceClass", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.quoteAirOffers({
      body: pricingBody,
      include: ["credit-card-fees", "bags"],
      forceClass: true,
    });
    expect(result).toEqual(sampleResponse);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/shopping/flight-offers/pricing");
    expect(url.searchParams.get("include")).toBe("credit-card-fees,bags");
    expect(url.searchParams.get("forceClass")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.amadeus+json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/vnd.amadeus+json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("X-HTTP-Method-Override")).toBe("GET");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(pricingBody);
  });

  test("omits optional query parameters and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/", headers: { "X-Extra": "1" } });
    await client.quoteAirOffers({ body: pricingBody, httpMethodOverride: "POST" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/shopping/flight-offers/pricing");
    expect(url.searchParams.has("include")).toBe(false);
    expect(url.searchParams.has("forceClass")).toBe(false);
    expect(calls[0]?.headers.get("X-HTTP-Method-Override")).toBe("POST");
    expect(calls[0]?.headers.get("X-Extra")).toBe("1");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("rejects payloads and options that violate the OpenAPI contract", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new OrchidClient({ fetch });
    await expect(
      client.quoteAirOffers({ body: { type: "flight-offers-pricing", flightOffers: [] } })
    ).rejects.toThrow("at least one flight offer");
    await expect(
      client.quoteAirOffers({
        body: { type: "flight-offers-pricing", flightOffers: Array.from({ length: 7 }, () => ({ id: "1", type: "flight-offer" })) },
      })
    ).rejects.toThrow("at most 6 flight offers");
    await expect(
      client.quoteAirOffers({ body: pricingBody, include: ["unknown-resource" as "bags"] })
    ).rejects.toThrow("Invalid include");
    await expect(
      client.quoteAirOffers({ body: pricingBody, httpMethodOverride: "GET\r\nInjected: 1" })
    ).rejects.toThrow("Invalid httpMethodOverride");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ code: 429 }] }, 429, { "Retry-After": "0" }) : json(sampleResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.quoteAirOffers({ body: pricingBody })).resolves.toEqual(sampleResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: 141, status: 503 }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.quoteAirOffers({ body: pricingBody }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: 141, status: 503 }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: 477, status: 400 }] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.quoteAirOffers({ body: pricingBody })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.quoteAirOffers({ body: pricingBody })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.quoteAirOffers({ body: pricingBody }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/shopping/flight-offers/pricing")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(sampleResponse));
    const hostile = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(hostile.quoteAirOffers({ body: pricingBody })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /shopping/flight-offers/pricing",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ body: { type: "x", flightOffers: [] } }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ body: pricingBody }).success).toBe(true);
    }
  });

  test("quote_air_offers handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "quote_air_offers");
    if (!tool) {
      throw new Error("quote_air_offers tool missing");
    }
    const result = await tool.handler({ body: pricingBody, include: ["bags"] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleResponse);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("include")).toBe("bags");
  });

  test("quote_air_offers validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: 477, status: 400 }] }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("quote_air_offers", { body: { type: "x" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("quote_air_offers", { body: pricingBody });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(sampleResponse)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-amadeus.com-amadeus-flight-offers-price-1.2.2-swagger");
  });
});
