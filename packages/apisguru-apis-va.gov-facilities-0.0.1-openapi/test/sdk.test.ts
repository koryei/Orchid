import { describe, expect, it } from "bun:test";
import {
  FacilitiesApiError,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  facilitiesQuerySchema,
  nearbyQuerySchema,
} from "../src/index";
import type { GeoFacilitiesResponse } from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const facility = {
  attributes: {
    facility_type: "va_health_facility",
    lat: 38.9311137,
    long: -77.0109110499999,
    name: "Washington VA Medical Center",
    operating_status: { code: "NORMAL" },
  },
  id: "vha_688",
  type: "va_facilities",
};

const facilitiesPage = {
  data: [facility],
  links: { self: "https://api.va.gov/services/va_facilities/v0/facilities?page=1" },
  meta: { pagination: { current_page: 1, per_page: 10, total_entries: 1, total_pages: 1 } },
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /facilities",
      "GET /facilities/all",
      "GET /facilities/{id}",
      "GET /ids",
      "GET /nearby",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("FacilitiesClient", () => {
  it("serializes query parameters for /facilities", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(facilitiesPage));
    const client = createClient({ baseUrl: "https://api.example.test", apiKey: "k-1", fetch });

    const page = await client.getFacilitiesByLocation({
      bbox: [-105.4, 39.4, -104.5, 40.1],
      mobile: false,
      page: 2,
      per_page: 5,
      services: ["PrimaryCare", "DentalServices"],
      state: "CO",
      type: "health",
    });

    expect(page.meta.pagination.total_entries).toBe(1);
    expect(page.data?.[0]?.id).toBe("vha_688");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://api.example.test");
    expect(url.pathname).toBe("/services/va_facilities/v0/facilities");
    expect(url.searchParams.getAll("bbox")).toEqual(["-105.4", "39.4", "-104.5", "40.1"]);
    expect(url.searchParams.getAll("services")).toEqual(["PrimaryCare", "DentalServices"]);
    expect(url.searchParams.get("state")).toBe("CO");
    expect(url.searchParams.get("type")).toBe("health");
    expect(url.searchParams.get("mobile")).toBe("false");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("5");
    expect(calls[0]?.headers.get("apikey")).toBe("k-1");
  });

  it("omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(facilitiesPage));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    await client.getFacilitiesByLocation({ ids: ["vha_688", "vha_644"] });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.search).toBe("?ids=vha_688&ids=vha_644");
    expect(calls[0]?.headers.get("apikey")).toBeNull();
  });

  it("retrieves a facility by ID and validates the ID format", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ data: facility }));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    const response = await client.getFacilityById("vha_688");

    expect(response.data.id).toBe("vha_688");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/services/va_facilities/v0/facilities/vha_688");
    expect(() => client.getFacilityById("bad id/../x")).toThrow("Invalid facility ID");
    expect(calls).toHaveLength(1);
  });

  it("requests the bulk download with an Accept header and parses CSV as text", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response("id,name\nvha_688,Washington VA Medical Center\n", {
          status: 200,
          headers: { "Content-Type": "text/csv" },
        }),
    );
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    const csv = await client.getAllFacilities({ accept: "text/csv" });

    expect(typeof csv).toBe("string");
    expect(csv).toContain("vha_688");
    expect(calls[0]?.headers.get("Accept")).toBe("text/csv");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/services/va_facilities/v0/facilities/all");
  });

  it("returns GeoJSON for the default bulk download", async () => {
    const geo: GeoFacilitiesResponse = { features: [], type: "FeatureCollection" };
    const { fetch, calls } = mockFetch(() => jsonResponse(geo));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    const result = await client.getAllFacilities();

    expect(result).toEqual(geo);
    expect(calls[0]?.headers.get("Accept")).toBe("application/geo+json");
  });

  it("retrieves all facility IDs filtered by type", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ data: ["vha_688", "vba_362b"] }));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    const ids = await client.getFacilityIds({ type: "benefits" });

    expect(ids.data).toEqual(["vha_688", "vba_362b"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/services/va_facilities/v0/ids");
    expect(url.searchParams.get("type")).toBe("benefits");
  });

  it("retrieves nearby facilities within a drive time", async () => {
    const nearby = {
      data: [{ attributes: { max_time: 20, min_time: 10 }, id: "vha_688", type: "nearby_facility" }],
      meta: { band_version: "APR2021" },
    };
    const { fetch, calls } = mockFetch(() => jsonResponse(nearby));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    const response = await client.getNearbyFacilities({ drive_time: 30, lat: 39.0, lng: -77.0 });

    expect(response.data?.[0]?.attributes.max_time).toBe(20);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/services/va_facilities/v0/nearby");
    expect(url.searchParams.get("lat")).toBe("39");
    expect(url.searchParams.get("lng")).toBe("-77");
    expect(url.searchParams.get("drive_time")).toBe("30");
  });

  it("awaits an async API key provider for each request", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => jsonResponse({ data: [] }));
    const client = createClient({
      apiKey: async () => {
        issued += 1;
        return `key-${issued}`;
      },
      baseUrl: "https://api.example.test",
      fetch,
    });

    await client.getFacilityIds();
    await client.getFacilityIds();

    expect(calls[0]?.headers.get("apikey")).toBe("key-1");
    expect(calls[1]?.headers.get("apikey")).toBe("key-2");
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("unavailable", { status: 503 }) : jsonResponse({ data: [] }),
    );
    const client = createClient({ baseUrl: "https://api.example.test", fetch, baseDelayMs: 1 });

    const ids = await client.getFacilityIds();

    expect(ids.data).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } }) : jsonResponse(facilitiesPage),
    );
    const client = createClient({ baseUrl: "https://api.example.test", fetch, baseDelayMs: 1 });

    const page = await client.getFacilitiesByLocation({ state: "CO" });

    expect(page.links.self.length).toBeGreaterThan(0);
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(JSON.stringify({ message: "Invalid API token" }), { status: 403 }),
    );
    const client = createClient({ baseUrl: "https://api.example.test", fetch, baseDelayMs: 1 });

    const error = await client.getFacilityIds().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(FacilitiesApiError);
    expect((error as FacilitiesApiError).status).toBe(403);
    expect((error as FacilitiesApiError).message).toBe("Invalid API token");
    expect(calls).toHaveLength(1);
  });

  it("extracts JSON:API error titles and details", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(JSON.stringify({ errors: [{ detail: "Facility not found", title: "Not Found" }] }), {
          status: 404,
        }),
    );
    const client = createClient({ baseUrl: "https://api.example.test", fetch, baseDelayMs: 1 });

    const error = await client.getFacilityById("vha_000").catch((err: unknown) => err);

    expect((error as FacilitiesApiError).message).toBe("Not Found: Facility not found");
    expect((error as FacilitiesApiError).status).toBe(404);
  });

  it("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    const error = await client.getFacilityIds().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(FacilitiesApiError);
    expect((error as FacilitiesApiError).message).toContain("Malformed JSON");
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: "https://api.example.test",
      fetch: hangingFetch,
      maxRetries: 0,
      timeoutMs: 5,
    });

    const error = await client.getFacilityIds().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "file:///etc/passwd" });

    const error = await client.getFacilityIds().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ data: [] }));
    const client = createClient({ baseUrl: "https://api.example.test", fetch, headers: { "X-Test": "a\r\nb" } });

    const error = await client.getFacilityIds().catch((err: unknown) => err);

    expect((error as Error).message).toContain("CRLF");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`);
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(mcpKeys.sort()).toEqual(sdkKeys.sort());
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through the get_facilities_by_location handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(facilitiesPage));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("get_facilities_by_location", { state: "CO" });

    expect(result).toEqual(facilitiesPage);
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("state")).toBe("CO");
  });

  it("invokes the SDK through the get_nearby_facilities handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ data: [] }));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    await callTool(client, "get_nearby_facilities", { lat: 39, lng: -77, drive_time: 20 });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/services/va_facilities/v0/nearby");
    expect(url.searchParams.get("drive_time")).toBe("20");
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://api.example.test", fetch });

    const badBbox = await callTool(client, "get_facilities_by_location", { bbox: [1, 2] }).catch(
      (err: unknown) => err,
    );
    const badId = await callTool(client, "get_facility_by_id", { id: "not-an-id" }).catch((err: unknown) => err);
    const badNearby = await callTool(client, "get_nearby_facilities", {}).catch((err: unknown) => err);

    expect(badBbox).toBeInstanceOf(Error);
    expect(badId).toBeInstanceOf(Error);
    expect(badNearby).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://api.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("accepts valid query shapes and rejects out-of-range values", () => {
    expect(facilitiesQuerySchema.safeParse({ lat: 39, long: -77, radius: 75 }).success).toBe(true);
    expect(facilitiesQuerySchema.safeParse({ lat: 200 }).success).toBe(false);
    expect(facilitiesQuerySchema.safeParse({ type: "hospital" }).success).toBe(false);
    expect(nearbyQuerySchema.safeParse({ lat: 39, lng: -77 }).success).toBe(true);
    expect(nearbyQuerySchema.safeParse({ drive_time: 20 }).success).toBe(false);
    expect(nearbyQuerySchema.safeParse({ lat: 39, lng: -77, drive_time: 25 }).success).toBe(false);
  });
});
