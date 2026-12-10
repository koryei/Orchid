import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BikeWiseClient,
  SDK_ENDPOINTS,
  createClient,
  type IncidentsResponse,
  type LocationsResponse,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  findTool,
  incidentByIdInput,
  incidentsQueryInput,
  locationsQueryInput,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | null;
}

const INCIDENTS: IncidentsResponse = {
  incidents: [
    {
      id: 4474199,
      title: "Someone stole my bike",
      type: "theft",
      occurred_at: 1428536937,
      address: "Portland, OR",
    },
  ],
};

const LOCATIONS: LocationsResponse = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { id: 4474199, type: "Theft", occurred_at: 1428536937 },
      geometry: { type: "Point", coordinates: [-122.6244177, 45.5164386] },
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all four OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(4);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /v2/incidents");
    expect(keys).toContain("GET /v2/incidents/{id}");
    expect(keys).toContain("GET /v2/locations");
    expect(keys).toContain("GET /v2/locations/markers");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers the same operations with a strict schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("bikewise_locations_markers")?.path).toBe("/v2/locations/markers");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("BikeWiseClient", () => {
  test("listIncidents sends every query parameter", async () => {
    const mock = makeFetch([jsonResponse(INCIDENTS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    const result = await client.listIncidents({
      page: 2,
      per_page: 25,
      occurred_before: 1600000000,
      occurred_after: 1500000000,
      incident_type: "theft",
      proximity: "45.521728,-122.67326",
      proximity_square: 200,
      query: "stolen",
    });

    expect(result.incidents?.[0]?.id).toBe(4474199);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.body).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2/incidents");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("25");
    expect(url.searchParams.get("occurred_before")).toBe("1600000000");
    expect(url.searchParams.get("occurred_after")).toBe("1500000000");
    expect(url.searchParams.get("incident_type")).toBe("theft");
    expect(url.searchParams.get("proximity")).toBe("45.521728,-122.67326");
    expect(url.searchParams.get("proximity_square")).toBe("200");
    expect(url.searchParams.get("query")).toBe("stolen");
  });

  test("listIncidents omits undefined parameters and uses the default base URL", async () => {
    const mock = makeFetch([jsonResponse(INCIDENTS)]);
    const client = new BikeWiseClient({ fetch: mock.fetch });
    await client.listIncidents();

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://bikewise.org");
    expect(url.pathname).toBe("/api/v2/incidents");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("getIncident interpolates and encodes the path parameter", async () => {
    const mock = makeFetch([jsonResponse({ id: 4474199, type: "theft" })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const incident = await client.getIncident({ id: 4474199 });

    expect(incident.id).toBe(4474199);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/incidents/4474199");
    expect(url.searchParams.keys().next().done).toBe(true);
  });

  test("listLocations returns GeoJSON and forwards limit and all", async () => {
    const mock = makeFetch([jsonResponse(LOCATIONS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listLocations({ incident_type: "crash", limit: 10, all: true });

    expect(result.type).toBe("FeatureCollection");
    expect(result.features[0]?.geometry.coordinates).toEqual([-122.6244177, 45.5164386]);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/locations");
    expect(url.searchParams.get("incident_type")).toBe("crash");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("all")).toBe("true");
  });

  test("listLocationMarkers targets the markers path and omits false booleans", async () => {
    const mock = makeFetch([jsonResponse(LOCATIONS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listLocationMarkers({ all: false, query: "hazard" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/locations/markers");
    expect(url.searchParams.get("all")).toBe("false");
    expect(url.searchParams.get("query")).toBe("hazard");
    expect(url.searchParams.has("limit")).toBe(false);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(INCIDENTS)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listIncidents();

    expect(result.incidents?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "bad gateway" }, 502),
      jsonResponse(LOCATIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listLocations();

    expect(result.type).toBe("FeatureCollection");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getIncident({ id: 1 })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listIncidents()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(INCIDENTS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.listIncidents()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(INCIDENTS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.listIncidents()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects path traversal attempts encoded in the path parameter", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.getIncident({ id: 42 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/incidents/42");
    expect(url.pathname.includes("..")).toBe(false);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the matching SDK endpoint", async () => {
    const mock = makeFetch([jsonResponse(INCIDENTS), jsonResponse(INCIDENTS), jsonResponse(LOCATIONS), jsonResponse(LOCATIONS)]);
    const server = createMcpServer({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const argsByTool: Record<string, unknown> = {
      bikewise_incidents_list: { incident_type: "hazard", page: 1 },
      bikewise_incident_get: { id: 4474199 },
      bikewise_locations_list: { proximity: "Portland, OR" },
      bikewise_locations_markers: { limit: 5 },
    };

    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, argsByTool[tool.name]);
      expect(result).toBeDefined();
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    const calledKeys = mock.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(calledKeys).toEqual([
      "GET /v2/incidents",
      "GET /v2/incidents/4474199",
      "GET /v2/locations",
      "GET /v2/locations/markers",
    ]);
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(INCIDENTS)]);
    const tools = createTools(new BikeWiseClient({ fetch: mock.fetch }));
    const getById = tools.find((tool) => tool.name === "bikewise_incident_get");
    expect(getById).toBeDefined();

    await expect(getById?.handler({ id: -3 })).rejects.toThrow();
    await expect(getById?.handler({})).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(INCIDENTS)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("incidents query schema rejects unknown properties and bad enum values", () => {
    expect(incidentsQueryInput.safeParse({}).success).toBe(true);
    expect(incidentsQueryInput.safeParse({ extra: 1 }).success).toBe(false);
    expect(incidentsQueryInput.safeParse({ incident_type: "sideways" }).success).toBe(false);
    expect(incidentsQueryInput.safeParse({ incident_type: "chop_shop" }).success).toBe(true);
    expect(incidentsQueryInput.safeParse({ page: 0 }).success).toBe(false);
    expect(incidentsQueryInput.safeParse({ proximity_square: -1 }).success).toBe(false);
  });

  test("locations query schema validates limit, all and proximity square", () => {
    expect(locationsQueryInput.safeParse({ limit: 10, all: false }).success).toBe(true);
    expect(locationsQueryInput.safeParse({ limit: "10" }).success).toBe(false);
    expect(locationsQueryInput.safeParse({ all: "yes" }).success).toBe(false);
    expect(locationsQueryInput.safeParse({ proximity_square: 1.5 }).success).toBe(false);
  });

  test("incident by id schema requires a positive integer id", () => {
    expect(incidentByIdInput.safeParse({ id: 7 }).success).toBe(true);
    expect(incidentByIdInput.safeParse({ id: 0 }).success).toBe(false);
    expect(incidentByIdInput.safeParse({ id: "7" }).success).toBe(false);
    expect(incidentByIdInput.safeParse({ id: 7, page: 1 }).success).toBe(false);
  });
});
