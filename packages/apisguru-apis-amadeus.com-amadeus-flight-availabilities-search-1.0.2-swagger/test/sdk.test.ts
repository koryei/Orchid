import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AvailabilityResponse,
  type FetchLike,
  type GetFlightAvailabilitiesQuery,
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

const QUERY: GetFlightAvailabilitiesQuery = {
  originDestinations: [
    {
      id: "1",
      originLocationCode: "BOS",
      destinationLocationCode: "MAD",
      departureDateTime: { date: "2023-11-14", time: "21:15:00" },
    },
  ],
  travelers: [{ id: "1", travelerType: "ADULT" }],
  sources: ["GDS"],
  searchCriteria: { includeClosedContent: false },
};

const AVAILABILITY_OK: AvailabilityResponse = {
  data: [
    {
      type: "flight-availability",
      id: "1",
      source: "GDS",
      duration: "PT10H35M",
      segments: [
        {
          id: "1",
          numberOfStops: 0,
          availabilityClasses: [{ class: "Y", numberOfBookableSeats: 9 }],
          carrierCode: "6X",
          number: "214",
          departure: { iataCode: "BOS", terminal: "E", at: "2023-11-14T20:25:00" },
          arrival: { iataCode: "LHR", terminal: "4", at: "2023-11-15T08:05:00" },
        },
      ],
    },
  ],
  dictionaries: { locations: { BOS: { cityCode: "BOS", countryCode: "US" } } },
  meta: { count: 1 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /shopping/availability/flight-availabilities",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("searchFlightAvailabilities");
  });
});

describe("OrchidClient", () => {
  test("searchFlightAvailabilities posts the payload with the required override header", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABILITY_OK));
    const client = new OrchidClient({ fetch });
    const result = await client.searchFlightAvailabilities(QUERY);

    expect(result).toEqual(AVAILABILITY_OK);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://test.api.amadeus.com/v1/shopping/availability/flight-availabilities"
    );
    expect(call?.headers.get("X-HTTP-Method-Override")).toBe("GET");
    expect(call?.headers.get("Content-Type")).toBe("application/vnd.amadeus+json");
    expect(call?.headers.get("Accept")).toBe("application/vnd.amadeus+json");
    expect(call?.headers.get("Authorization")).toBeNull();
    expect(JSON.parse(call?.body ?? "{}")).toEqual(QUERY);
  });

  test("forwards a bearer token and a custom override", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABILITY_OK));
    const client = createClient({ fetch, baseUrl: "https://example.test/v1/" });
    await client.searchFlightAvailabilities(
      QUERY,
      { httpMethodOverride: "POST", accessToken: "tok" },
      {}
    );

    const call = calls[0];
    expect(call?.url).toBe("https://example.test/v1/shopping/availability/flight-availabilities");
    expect(call?.headers.get("X-HTTP-Method-Override")).toBe("POST");
    expect(call?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json(AVAILABILITY_OK)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchFlightAvailabilities(QUERY)).resolves.toEqual(AVAILABILITY_OK);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ status: 503 }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchFlightAvailabilities(QUERY).catch((err: unknown) => err);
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
    await expect(client.searchFlightAvailabilities(QUERY)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchFlightAvailabilities(QUERY)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(AVAILABILITY_OK));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.searchFlightAvailabilities(QUERY)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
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
      client.searchFlightAvailabilities(QUERY, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/shopping/availability/flight-availabilities")).toThrow(
      "Unsupported protocol"
    );
  });

  test("buildUrl serialises query parameters", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/shopping/availability/flight-availabilities", {
      limit: 10,
      verbose: true,
      skip: undefined,
    });
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("verbose")).toBe("true");
    expect(url.searchParams.has("skip")).toBe(false);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /shopping/availability/flight-availabilities",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(
        tool.inputSchema.safeParse({
          data: { originDestinations: [], travelers: [], sources: ["GDS"] },
        }).success
      ).toBe(false);
      expect(
        tool.inputSchema.safeParse({
          data: {
            originDestinations: [{}],
            travelers: [{ id: "1", travelerType: "ADULT" }],
            sources: ["GDS"],
          },
        }).success
      ).toBe(true);
    }
  });

  test("search_flight_availabilities handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABILITY_OK));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_flight_availabilities");
    if (!tool) {
      throw new Error("search_flight_availabilities tool missing");
    }
    const result = await tool.handler({ data: QUERY });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(AVAILABILITY_OK);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("X-HTTP-Method-Override")).toBe("GET");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(QUERY);
  });

  test("search_flight_availabilities reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: 477 }] }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("search_flight_availabilities", { data: QUERY });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("search_flight_availabilities rejects invalid input without calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABILITY_OK));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_flight_availabilities", {
      data: { originDestinations: [{}], travelers: [], sources: [] },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(AVAILABILITY_OK)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toContain("amadeus-flight-availabilities-search");
  });
});
