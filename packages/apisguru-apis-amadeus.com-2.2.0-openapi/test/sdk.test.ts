import { describe, expect, test } from "bun:test";
import {
  AmadeusError,
  DEFAULT_BASE_URL,
  FlightOffersClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  createMcpTools,
  findTool,
  getFlightOffersInput,
  searchFlightOffersInput,
} from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (captured: Captured, call: number) => Response,
  captured: Captured[] = []
): typeof globalThis.fetch {
  let call = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    captured.push(record);
    call += 1;
    return responder(record, call);
  };
  return impl as typeof globalThis.fetch;
}

const jsonResponse = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/vnd.amadeus+json", ...headers },
  });

const SPEC_ENDPOINTS = [
  { method: "GET", path: "/shopping/flight-offers", operationId: "getFlightOffers" },
  { method: "POST", path: "/shopping/flight-offers", operationId: "searchFlightOffers" },
];

const OFFERS = {
  data: [{ id: "1", type: "flight-offer", price: { grandTotal: "546.70", currency: "EUR" } }],
  dictionaries: { carriers: { TR: "SCOOT" } },
  meta: { count: 1 },
};

const QUERY = {
  originDestinations: [
    {
      id: "1",
      originLocationCode: "RIO",
      destinationLocationCode: "MAD",
      departureDateTimeRange: { date: "2020-08-01", time: "10:00:00" },
    },
  ],
  travelers: [{ id: "1", travelerType: "ADULT" as const }],
  sources: ["GDS" as const],
  searchCriteria: { maxFlightOffers: 2 },
};

const SEARCH_PARAMS = {
  originLocationCode: "SYD",
  destinationLocationCode: "BKK",
  departureDate: "2021-02-01",
  adults: 1,
};

function validInput(name: string): unknown {
  if (name === "getFlightOffers") return SEARCH_PARAMS;
  return QUERY;
}

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => ({ method: e.method, path: e.path, operationId: e.operationId }))).toEqual(
      SPEC_ENDPOINTS
    );
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.map((t) => ({ method: t.method, path: t.path }))).toEqual(
      SPEC_ENDPOINTS.map((e) => ({ method: e.method, path: e.path }))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("FlightOffersClient", () => {
  test("getFlightOffers builds the query string on the default base URL", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      accessToken: "token-1",
      fetch: mockFetch(() => jsonResponse(OFFERS), captured),
    });
    const result = await client.getFlightOffers({
      ...SEARCH_PARAMS,
      returnDate: "2021-02-05",
      adults: 2,
      children: 1,
      travelClass: "BUSINESS",
      includedAirlineCodes: "6X,7X",
      nonStop: true,
      currencyCode: "EUR",
      maxPrice: 300,
      max: 3,
    });
    expect(result.data.length).toBe(1);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(`${url.origin}${url.pathname}`).toBe(`${DEFAULT_BASE_URL}/shopping/flight-offers`);
    expect(url.searchParams.get("originLocationCode")).toBe("SYD");
    expect(url.searchParams.get("destinationLocationCode")).toBe("BKK");
    expect(url.searchParams.get("departureDate")).toBe("2021-02-01");
    expect(url.searchParams.get("returnDate")).toBe("2021-02-05");
    expect(url.searchParams.get("adults")).toBe("2");
    expect(url.searchParams.get("children")).toBe("1");
    expect(url.searchParams.get("travelClass")).toBe("BUSINESS");
    expect(url.searchParams.get("includedAirlineCodes")).toBe("6X,7X");
    expect(url.searchParams.get("nonStop")).toBe("true");
    expect(url.searchParams.get("currencyCode")).toBe("EUR");
    expect(url.searchParams.get("maxPrice")).toBe("300");
    expect(url.searchParams.get("max")).toBe("3");
    expect(url.searchParams.has("infants")).toBe(false);
    expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call.body).toBeUndefined();
  });

  test("searchFlightOffers posts JSON with the method override header", async () => {
    const captured: Captured[] = [];
    const client = new FlightOffersClient({
      fetch: mockFetch(() => jsonResponse(OFFERS), captured),
    });
    const result = await client.searchFlightOffers(QUERY, "POST");
    expect(result.meta?.count).toBe(1);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/shopping/flight-offers`);
    expect(call.headers.get("X-HTTP-Method-Override")).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/vnd.amadeus+json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(QUERY);
  });

  test("honours a custom base URL and extra headers", async () => {
    const captured: Captured[] = [];
    const client = new FlightOffersClient({
      baseUrl: "https://example.test/v2/",
      headers: { "X-Tenant": "orchid" },
      fetch: mockFetch(() => jsonResponse(OFFERS), captured),
    });
    await client.getFlightOffers(SEARCH_PARAMS);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(new URL(call.url).origin).toBe("https://example.test");
    expect(new URL(call.url).pathname).toBe("/v2/shopping/flight-offers");
    expect(call.headers.get("X-Tenant")).toBe("orchid");
  });

  test("throws AmadeusError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errors: [{ code: 477, title: "INVALID FORMAT", status: 400 }] }, 400)),
    });
    const error = await client.getFlightOffers(SEARCH_PARAMS).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AmadeusError);
    const err = error as AmadeusError;
    expect(err.status).toBe(400);
    expect((err.body as { errors: { title: string }[] }).errors[0]?.title).toBe("INVALID FORMAT");
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3 ? jsonResponse({ errors: [{ title: "SYSTEM ERROR HAS OCCURRED" }] }, 503) : jsonResponse(OFFERS),
        captured
      ),
    });
    const result = await client.searchFlightOffers(QUERY);
    expect(result.data[0]?.id).toBe("1");
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errors: [] }, 502), captured),
    });
    const error = await client.getFlightOffers(SEARCH_PARAMS).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AmadeusError);
    expect((error as AmadeusError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.getFlightOffers(SEARCH_PARAMS).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.searchFlightOffers(QUERY).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AmadeusError);
    expect((error as AmadeusError).status).toBe(200);
  });

  test("blocks CRLF header injection", async () => {
    const client = createClient({ accessToken: "token\r\nX-Injected: 1", fetch: mockFetch(() => jsonResponse(OFFERS)) });
    const error = await client.getFlightOffers(SEARCH_PARAMS).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AmadeusError);
    expect((error as Error).message).toContain("CRLF");
  });

  test("rejects non-http base URLs", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse(OFFERS)) });
    const error = await client.getFlightOffers(SEARCH_PARAMS).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AmadeusError);
    expect((error as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("getFlightOffers handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse(OFFERS), captured) });
    const tool = tools.find((t) => t.name === "getFlightOffers");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({ ...SEARCH_PARAMS, max: 2 })) as { data: { id: string }[] };
    expect(result.data[0]?.id).toBe("1");
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(new URL(call.url).searchParams.get("max")).toBe("2");
  });

  test("searchFlightOffers handler forwards the query and default method override", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse(OFFERS), captured) });
    const tool = tools.find((t) => t.name === "searchFlightOffers");
    if (!tool) throw new Error("tool missing");
    await tool.handler(QUERY);
    const call = captured[0];
    if (!call) throw new Error("expected one captured request");
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-HTTP-Method-Override")).toBe("GET");
    expect(JSON.parse(call.body ?? "{}")).toEqual(QUERY);
  });

  test("every MCP handler dispatches to its own SDK operation", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse(OFFERS), captured) });
    for (const tool of tools) {
      await tool.handler(validInput(tool.name));
    }
    expect(captured.map((c) => c.method)).toEqual(SPEC_ENDPOINTS.map((e) => e.method));
    expect(captured.map((c) => new URL(c.url).pathname)).toEqual(SPEC_ENDPOINTS.map((e) => `/v2${e.path}`));
  });

  test("strict schemas reject unknown keys, bad IATA codes and missing required fields", () => {
    expect(getFlightOffersInput.safeParse({}).success).toBe(false);
    expect(getFlightOffersInput.safeParse({ ...SEARCH_PARAMS, originLocationCode: "sydney" }).success).toBe(false);
    expect(getFlightOffersInput.safeParse({ ...SEARCH_PARAMS, unexpected: true }).success).toBe(false);
    expect(getFlightOffersInput.safeParse({ ...SEARCH_PARAMS, adults: 10 }).success).toBe(false);
    expect(getFlightOffersInput.safeParse({ ...SEARCH_PARAMS, departureDate: "01/02/2021" }).success).toBe(false);
    expect(getFlightOffersInput.safeParse(SEARCH_PARAMS).success).toBe(true);
    expect(searchFlightOffersInput.safeParse({ originDestinations: QUERY.originDestinations }).success).toBe(false);
    expect(searchFlightOffersInput.safeParse({ ...QUERY, sources: ["NDC"] }).success).toBe(false);
    expect(searchFlightOffersInput.safeParse(QUERY).success).toBe(true);
  });

  test("findTool resolves tools by name and unknown names are undefined", () => {
    expect(findTool("getFlightOffers")?.method).toBe("GET");
    expect(findTool("searchFlightOffers")?.path).toBe("/shopping/flight-offers");
    expect(findTool("missing")).toBeUndefined();
  });
});
