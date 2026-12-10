import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FlightOfferUpsellIn,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const OFFER_IN: FlightOfferUpsellIn = {
  type: "flight-offers-upselling",
  flightOffers: [{ type: "flight-offer", id: "1" }],
  payments: [{ binNumber: 123456, brand: "VISA_IXARIS", flightOfferIds: ["1"] }],
};

const UPSELL_OK = {
  data: [{ type: "flight-offer", id: "2" }],
  dictionaries: { locations: { CDG: { cityCode: "PAR", countryCode: "FR" } } },
  meta: { count: 1 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /shopping/flight-offers/upselling",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("upsellAirOffers");
  });
});

describe("OrchidClient", () => {
  test("upsellAirOffers posts the payload with the required override header", async () => {
    const { fetch, calls } = mockFetch(() => json(UPSELL_OK));
    const client = new OrchidClient({ fetch });
    const result = await client.upsellAirOffers(OFFER_IN);

    expect(result).toEqual(UPSELL_OK);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://test.api.amadeus.com/v1/shopping/flight-offers/upselling");
    expect(call?.headers.get("X-HTTP-Method-Override")).toBe("GET");
    expect(call?.headers.get("Content-Type")).toBe("application/vnd.amadeus+json");
    expect(call?.headers.get("Accept")).toBe("application/vnd.amadeus+json");
    expect(call?.headers.get("Authorization")).toBeNull();
    expect(JSON.parse(call?.body ?? "{}")).toEqual(OFFER_IN);
  });

  test("upsellAirOffers forwards a bearer token and a custom override", async () => {
    const { fetch, calls } = mockFetch(() => json(UPSELL_OK));
    const client = createClient({ fetch, baseUrl: "https://example.test/v1/" });
    await client.upsellAirOffers(OFFER_IN, { httpMethodOverride: "POST", accessToken: "tok" });

    const call = calls[0];
    expect(call?.url).toBe("https://example.test/v1/shopping/flight-offers/upselling");
    expect(call?.headers.get("X-HTTP-Method-Override")).toBe("POST");
    expect(call?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json(UPSELL_OK)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.upsellAirOffers(OFFER_IN)).resolves.toEqual(UPSELL_OK);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ status: 503 }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.upsellAirOffers(OFFER_IN).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ status: 503 }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: 477 }] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.upsellAirOffers(OFFER_IN)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.upsellAirOffers(OFFER_IN)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(UPSELL_OK));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.upsellAirOffers(OFFER_IN)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.upsellAirOffers(OFFER_IN, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/shopping/flight-offers/upselling")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /shopping/flight-offers/upselling",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(
        tool.inputSchema.safeParse({ data: { type: "flight-offers-upselling", flightOffers: [] } }).success
      ).toBe(false);
    }
  });

  test("upsell_air_offers handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(UPSELL_OK));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "upsell_air_offers");
    if (!tool) {
      throw new Error("upsell_air_offers tool missing");
    }
    const result = await tool.handler({ data: OFFER_IN });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(UPSELL_OK);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("X-HTTP-Method-Override")).toBe("GET");
  });

  test("upsell_air_offers reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: 477 }] }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("upsell_air_offers", { data: OFFER_IN });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("upsell_air_offers rejects invalid input without calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(UPSELL_OK));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("upsell_air_offers", { data: { type: "x", flightOffers: [] } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(UPSELL_OK)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toContain("amadeus-branded-fares-upsell");
  });
});
