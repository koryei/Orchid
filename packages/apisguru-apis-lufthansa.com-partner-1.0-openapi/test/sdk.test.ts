import { describe, expect, test } from "bun:test";
import { LufthansaApiError, LufthansaClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): LufthansaClient {
  return new LufthansaClient({
    baseUrl: "https://api.lufthansa.com/v1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("LufthansaClient transport", () => {
  test("baggageTripAndContact interpolates the path parameter and sends Accept", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { baggage: [] }));
    const client = makeClient(fetch);
    const result = await client.baggageTripAndContact({ searchID: "ABC123", accept: "application/json" });
    expect(result).toEqual({ baggage: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.lufthansa.com/v1/baggage/baggagetripandcontact/ABC123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("allFares serialises every query parameter with kebab-case names", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { fares: [] }));
    const client = makeClient(fetch);
    await client.allFares({
      catalogues: "4U;OS",
      origin: "FRA",
      destination: "MAD",
      travelDate: "2016-10-20",
      returnDate: "2016-10-31",
      cabinClass: "business",
      travelers: "(adult=2)",
      fareFamily: "smart",
      trackingid: "trk-1",
      accept: "application/xml",
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/offers/fares/allfares");
    expect(url.searchParams.get("catalogues")).toBe("4U;OS");
    expect(url.searchParams.get("origin")).toBe("FRA");
    expect(url.searchParams.get("destination")).toBe("MAD");
    expect(url.searchParams.get("travel-date")).toBe("2016-10-20");
    expect(url.searchParams.get("return-date")).toBe("2016-10-31");
    expect(url.searchParams.get("cabin-class")).toBe("business");
    expect(url.searchParams.get("travelers")).toBe("(adult=2)");
    expect(url.searchParams.get("fare-family")).toBe("smart");
    expect(url.searchParams.get("trackingid")).toBe("trk-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml");
  });

  test("ondRoute interpolates both path parameters and pagination query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { routes: [] }));
    const client = makeClient(fetch);
    await client.ondRoute({ origin: "FRA", destination: "MAD", accept: "application/json", limit: "50", offset: "10" });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/offers/ond/route/FRA/MAD");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("offset")).toBe("10");
  });

  test("autoCheckIn issues a PUT with the emailAddress query parameter", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(
      client.autoCheckIn({ ticketnumber: "2201234567890", emailAddress: "guest@example.com", accept: "application/json" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/preflight/autocheckin/2201234567890");
    expect(url.searchParams.get("emailAddress")).toBe("guest@example.com");
  });

  test("orders interpolates orderID and traveller surname", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { order: { id: "ORD-1" } }));
    const client = makeClient(fetch);
    const result = await client.orders({ orderID: "ORD-1", name: "Doe", accept: "application/json" });
    expect(result).toEqual({ order: { id: "ORD-1" } });
    expect(calls[0]?.url).toBe("https://api.lufthansa.com/v1/orders/orders/ORD-1/Doe");
  });

  test("priceOffers sends required date query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { offer: { price: 99 } }));
    const client = makeClient(fetch);
    const result = await client.priceOffers({
      origin: "FRA",
      destination: "MAD",
      departureDate: "2024-05-01",
      returnDate: "2024-05-08",
    });
    expect(result).toEqual({ offer: { price: 99 } });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/promotions/priceoffers/flights/ond/FRA/MAD");
    expect(url.searchParams.get("departureDate")).toBe("2024-05-01");
    expect(url.searchParams.get("returnDate")).toBe("2024-05-08");
    expect(url.searchParams.has("service")).toBe(false);
  });

  test("seatDetails forwards aircraft, cabin and language", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { seats: [] }));
    const client = makeClient(fetch);
    await client.seatDetails({ aircraftCode: "744", cabinCode: "C", accept: "application/json", lang: "en" });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/references/seatdetails/744/C");
    expect(url.searchParams.get("lang")).toBe("en");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { ok: true })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.ondStatus({ accept: "application/json" });
    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { top: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.topOnd({ accept: "application/json", origin: "DE" });
    expect(result).toEqual({ top: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces a LufthansaApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Not found" }));
    const client = makeClient(fetch);
    const err = await client.lowestFares({
      catalogues: "4U",
      origin: "FRA",
      destination: "MAD",
      travelDate: "2016-10-20",
      accept: "application/json",
    }).catch((caught: unknown) => caught);
    expect(err instanceof LufthansaApiError).toBe(true);
    const apiError = err as LufthansaApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Not found");
  });

  test("mints and caches an OAuth token from client credentials", async () => {
    const { fetch, calls } = mockTransport((call) => {
      if (call.url.endsWith("/partners/oauth/token")) {
        return jsonResponse(200, { access_token: "oauth-token", expires_in: 3600 });
      }
      return jsonResponse(200, { ok: true });
    });
    const client = new LufthansaClient({
      fetch,
      maxRetries: 0,
      clientId: "id",
      clientSecret: "secret",
    });
    await client.ondStatus({ accept: "application/json" });
    await client.topOnd({ accept: "application/json" });
    const tokenCalls = calls.filter((call) => call.url.endsWith("/partners/oauth/token"));
    expect(tokenCalls).toHaveLength(1);
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer oauth-token");
    expect(calls[2]?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new LufthansaClient({
      token: "t",
      fetch: hangingFetch as typeof globalThis.fetch,
      maxRetries: 0,
      timeoutMs: 5,
    });
    await expect(client.ondStatus({ accept: "application/json" })).rejects.toThrow();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://api.lufthansa.com/v1",
      "/references/seatdetails/{aircraftCode}/{cabinCode}",
      { aircraftCode: "744", cabinCode: "C" },
      { lang: "en", missing: undefined }
    );
    expect(url).toBe("https://api.lufthansa.com/v1/references/seatdetails/744/C?lang=en");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://api.lufthansa.com/v1", "/orders/orders/{orderID}/{name}", { orderID: "../admin", name: "x" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/offers/ond/status")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.lufthansa.com/v1", "/orders/orders/{orderID}/{name}", { orderID: "1" })).toThrow(
      "Missing required path parameter: name"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://api.lufthansa.com/v1", "/offers/ond/status", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("all_fares handler validates and reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { fares: [{ price: 42 }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "all_fares",
      { catalogues: "4U;OS", origin: "FRA", destination: "MAD", travelDate: "2016-10-20" },
      client
    );
    expect(result).toEqual({ fares: [{ price: 42 }] });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/offers/fares/allfares");
    expect(url.searchParams.get("origin")).toBe("FRA");
  });

  test("auto_check_in handler forwards the ticket number and email", async () => {
    const { fetch, calls } = mockTransport(() => new Response(JSON.stringify({ checkedIn: true }), { status: 200 }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "auto_check_in",
      { ticketnumber: "2201", emailAddress: "guest@example.com", accept: "application/json" },
      client
    );
    expect(result).toEqual({ checkedIn: true });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(String(calls[0]?.url)).searchParams.get("emailAddress")).toBe("guest@example.com");
  });

  test("seat_details handler rejects an out-of-range cabin code", () => {
    const tool = MCP_TOOLS_BY_NAME.get("seat_details");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ aircraftCode: "744", cabinCode: "X", accept: "application/json" }).success).toBe(
      false
    );
    expect(tool?.inputSchema.safeParse({ aircraftCode: "744", cabinCode: "C", accept: "application/json" }).success).toBe(
      true
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("orders");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ orderID: "1", accept: "application/json" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ orderID: "1", name: "Doe", accept: "application/json", extra: true }).success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ orderID: "1", name: "Doe", accept: "application/json" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "PUT", "DELETE"]).toContain(ep.method);
    }
  });
});
