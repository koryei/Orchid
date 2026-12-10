import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const airportPayload = {
  AirportResource: {
    Airports: { Airport: { AirportCode: "FRA", CityCode: "FRA", CountryCode: "DE" } },
    Meta: { "@Version": "1.0", TotalCount: 1 },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(15);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((entry) => entry.path)).toContain(
      "/references/airports/nearest/{latitude},{longitude}"
    );
  });
});

describe("OrchidClient", () => {
  test("airports builds the path, query and required headers", async () => {
    const { fetch, calls } = mockFetch(() => json(airportPayload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.airports({
      airportCode: "FRA",
      lang: "de",
      limit: "10",
      LHoperated: true,
    });
    expect(result.AirportResource?.Airports?.Airport?.AirportCode).toBe("FRA");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.lufthansa.com");
    expect(url.pathname).toBe("/v1/references/airports/FRA");
    expect(url.searchParams.get("lang")).toBe("de");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("LHoperated")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("cargo route and shipment tracking encode path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = createClient({ fetch, accessToken: "t" });
    await client.cargoGetRoute({
      origin: "FRA",
      destination: "HKG",
      fromDate: "2017-07-15",
      productCode: "YNZ",
    });
    await client.cargoShipmentTracking({ aWBPrefix: "020", aWBNumber: "08002050" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/cargo/getRoute/FRA-HKG/2017-07-15/YNZ");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/cargo/shipmentTracking/020-08002050");
  });

  test("nearest airports and flight status endpoints carry query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ FlightStatusResource: {} }));
    const client = new OrchidClient({ fetch, accessToken: "t" });
    await client.airportsNearest({ latitude: 49, longitude: 8, lang: "en" });
    await client.flightStatusArrivals({
      airportCode: "HAM",
      fromDateTime: "2017-07-15T10:00",
      limit: "5",
      offset: "0",
    });
    await client.flightStatus({ flightNumber: "LH400", date: "2017-07-15" });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/v1/references/airports/nearest/49,8");
    expect(first.searchParams.get("lang")).toBe("en");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/v1/operations/flightstatus/arrivals/HAM/2017-07-15T10:00");
    expect(second.searchParams.get("limit")).toBe("5");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      "/v1/operations/flightstatus/LH400/2017-07-15"
    );
  });

  test("schedules forwards directFlights as a boolean query value", async () => {
    const { fetch, calls } = mockFetch(() => json({ ScheduleResource: {} }));
    const client = new OrchidClient({ fetch, accessToken: "t" });
    await client.schedules({
      origin: "ZRH",
      destination: "FRA",
      fromDateTime: "2017-07-15",
      directFlights: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/operations/schedules/ZRH/FRA/2017-07-15");
    expect(url.searchParams.get("directFlights")).toBe("true");
  });

  test("performs the OAuth2 client-credentials flow once and reuses the token", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/oauth/token")
        ? json({ access_token: "issued-token", expires_in: 3600 })
        : json({ Airlines: {} })
    );
    const client = new OrchidClient({ fetch, clientId: "id", clientSecret: "secret" });
    await client.airlines({ airlineCode: "LH" });
    await client.airlines({ airlineCode: "OS" });
    const tokenCalls = calls.filter((call) => call.url.includes("/oauth/token"));
    expect(tokenCalls).toHaveLength(1);
    expect(tokenCalls[0]?.method).toBe("POST");
    expect(tokenCalls[0]?.body).toContain("grant_type=client_credentials");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer issued-token");
    expect(calls[2]?.headers.get("Authorization")).toBe("Bearer issued-token");
  });

  test("concurrent calls share a single in-flight token refresh", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/oauth/token")
        ? json({ access_token: "shared-token", expires_in: 60 })
        : json({ Cities: {} })
    );
    const client = new OrchidClient({ fetch, clientId: "id", clientSecret: "secret" });
    await Promise.all([
      client.cities({ cityCode: "BER" }),
      client.cities({ cityCode: "MUC" }),
      client.cities({ cityCode: "HAM" }),
    ]);
    expect(calls.filter((call) => call.url.includes("/oauth/token"))).toHaveLength(1);
  });

  test("requires credentials when no token is configured", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    const error = await client.countries({ countryCode: "DE" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Authentication required");
    }
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Lounges: {} })
    );
    const client = new OrchidClient({ fetch, accessToken: "t", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.lounges({ location: "ZRH" })).resolves.toEqual({ Lounges: {} });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, accessToken: "t", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.aircraft({ aircraftCode: "33P" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, accessToken: "t", maxRetries: 3 });
    await expect(client.countries({ countryCode: "DE" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, accessToken: "t", maxRetries: 0 });
    await expect(
      client.seatmaps({
        flightNumber: "LH2037",
        origin: "TXL",
        destination: "MUC",
        date: "2017-07-15",
        cabinClass: "M",
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("honours an XML Accept override and returns the raw body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("<AirportResource/>", { status: 200 }));
    const client = new OrchidClient({ fetch, accessToken: "t" });
    const result = await client.countries({ countryCode: "DE" }, { accept: "application/xml" });
    expect(calls[0]?.headers.get("Accept")).toBe("application/xml");
    expect(result).toBe("<AirportResource/>");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: "t", maxRetries: 0 });
    await expect(
      client.flightStatusDepartures(
        { airportCode: "HAM", fromDateTime: "2017-07-15T10:00" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("blocks unsafe path parameters, headers and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/references/cities/BER")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ accessToken: "t" });
    expect(() => safe.airports({ airportCode: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => safe.countries({ countryCode: "DE" }, { accept: "bad\r\nvalue" })).toThrow(
      "Invalid control character in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("references_airports handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(airportPayload));
    const tools = createMcpTools(new OrchidClient({ fetch, accessToken: "t" }));
    const tool = tools.find((entry) => entry.name === "references_airports");
    if (!tool) {
      throw new Error("references_airports tool missing");
    }
    const result = await tool.handler({ airportCode: "FRA" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain('"AirportCode":"FRA"');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: "t" }));
    const invalid = await server.callTool("references_countries", { countryCode: "DEU" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("references_countries", { countryCode: "DE" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("cargo route tool rejects unknown product codes", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("cargo_get_route", {
      origin: "FRA",
      destination: "HKG",
      fromDate: "2017-07-15",
      productCode: "ZZZ",
    });
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
