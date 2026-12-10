import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DFlightClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client.js";
import {
  DistanceInput,
  MCP_TOOLS,
  WxDistanceInput,
  createMcpTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

function requestUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function createMockFetch(responses: readonly MockResponse[]): {
  fetch: FetchLike;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: requestUrl(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const current = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    const payload = current.body === undefined ? "" : JSON.stringify(current.body);
    return new Response(payload, {
      status: current.status ?? 200,
      headers: { "Content-Type": "application/json", ...(current.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl, calls };
}

const POLYGON = {
  type: "Polygon",
  coordinates: [
    [
      [-82.997, 39.955],
      [-82.96, 39.97],
      [-82.99, 39.96],
      [-82.997, 39.955],
    ],
  ],
};

const ROUTE = {
  type: "LineString",
  coordinates: [
    [-89.353316, 29.270685],
    [-89.36921, 29.290526],
  ],
};

const FOUND = {
  found: {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [-82.997126, 39.95534] },
        properties: { ident: "5OH8", name: "Joseph Skilken & Company" },
      },
    ],
  },
};

const AIRSPACE_FOUND = {
  found: [
    {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: { type: "Polygon", coordinates: [[[-86.21, 41.67]]] },
          properties: { airspace_type: "CAS", cas_class: "C", name: "SOUTH BEND CLASS C" },
        },
      ],
    },
  ],
};

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(24);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("POST /us/v1/aerodromes/distance-query");
    expect(keys).toContain("POST /us/v1/airspace/route-query");
    expect(keys).toContain("POST /us/v1/restrictions/polygon-query");
    expect(keys).toContain("POST /us/v1/wx-forecast/route-query");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.endsWith("_post")).toBe(true);
    }
  });
});

describe("DFlightClient", () => {
  test("aerodromesByDistance posts JSON to the documented path", async () => {
    const mock = createMockFetch([{ body: FOUND }]);
    const client = createClient({ fetch: mock.fetch, apiKey: "demo-key" });

    const result = await client.aerodromesByDistance({
      latitude: 39.94,
      longitude: -82.97,
      distance: 5000,
    });

    expect(result.found.features?.[0]?.properties?.ident).toBe("5OH8");
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.url).toBe(
      "https://dflight-api.ljaero.com/us/v1/aerodromes/distance-query",
    );
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.headers.get("x-api-key")).toBe("demo-key");
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(mock.calls[0]?.body))).toEqual({
      latitude: 39.94,
      longitude: -82.97,
      distance: 5000,
    });
  });

  test("airspaceByPolygon sends poly and asptypes and returns a list of collections", async () => {
    const mock = createMockFetch([{ body: AIRSPACE_FOUND }]);
    const client = new DFlightClient({ fetch: mock.fetch });

    const result = await client.airspaceByPolygon({ poly: POLYGON, asptypes: ["CAS", "SUA"] });

    expect(result.found).toHaveLength(1);
    expect(result.found[0]?.features?.[0]?.properties?.airspace_type).toBe("CAS");
    const body = JSON.parse(String(mock.calls[0]?.body));
    expect(body.asptypes).toEqual(["CAS", "SUA"]);
    expect(body.poly.type).toBe("Polygon");
  });

  test("weatherByRoute validates hours and wxtypes before sending", async () => {
    const mock = createMockFetch([{ body: FOUND }]);
    const client = createClient({ fetch: mock.fetch });

    await client.weatherByRoute({ route: ROUTE, wxtypes: ["VIS", "SKY"], hours: 3 });

    const body = JSON.parse(String(mock.calls[0]?.body));
    expect(body.hours).toBe(3);
    expect(body.wxtypes).toEqual(["VIS", "SKY"]);
    expect(mock.calls[0]?.url).toBe(
      "https://dflight-api.ljaero.com/us/v1/wx-forecast/route-query",
    );
  });

  test("each service group reaches its own path prefix", async () => {
    const mock = createMockFetch([{ body: FOUND }]);
    const client = createClient({ fetch: mock.fetch });

    await client.obstaclesByDistance({ latitude: 40.23, longitude: -79.96, distance: 1500 });
    await client.restrictionsByPolygon({ poly: POLYGON });
    await client.specialSecurityAreasByRoute({ route: ROUTE });
    await client.uasOperatingAreasByDistance({
      latitude: 36.36,
      longitude: -94.07,
      distance: 25000,
    });
    await client.venuesByPolygon({ poly: POLYGON });

    expect(mock.calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/us/v1/obstacles/distance-query",
      "/us/v1/restrictions/polygon-query",
      "/us/v1/ssa/route-query",
      "/us/v1/uoa/distance-query",
      "/us/v1/venues/polygon-query",
    ]);
  });

  test("honours a custom base URL with a trailing slash", async () => {
    const mock = createMockFetch([{ body: FOUND }]);
    const client = new DFlightClient({ baseUrl: "https://example.test/root/", fetch: mock.fetch });

    await client.aerodromesByRoute({ route: ROUTE });

    expect(mock.calls[0]?.url).toBe("https://example.test/root/us/v1/aerodromes/route-query");
  });
});

describe("input hardening", () => {
  test("rejects out-of-range coordinates and distances without calling fetch", async () => {
    const mock = createMockFetch([{ body: FOUND }]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.aerodromesByDistance({ latitude: 91, longitude: 0, distance: 100 }),
    ).rejects.toThrow("latitude");
    await expect(
      client.aerodromesByDistance({ latitude: 0, longitude: 181, distance: 100 }),
    ).rejects.toThrow("longitude");
    await expect(
      client.obstaclesByDistance({ latitude: 0, longitude: 0, distance: 0 }),
    ).rejects.toThrow("distance");
    await expect(
      client.obstaclesByDistance({ latitude: 0, longitude: 0, distance: 25001 }),
    ).rejects.toThrow("distance");
    expect(mock.calls).toHaveLength(0);
  });

  test("rejects unknown airspace and weather types", async () => {
    const mock = createMockFetch([{ body: AIRSPACE_FOUND }]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.airspaceByDistance({
        latitude: 0,
        longitude: 0,
        distance: 100,
        asptypes: ["XYZ"],
      }),
    ).rejects.toThrow("Invalid asptypes entry");
    await expect(
      client.weatherByDistance({
        latitude: 0,
        longitude: 0,
        distance: 100,
        wxtypes: ["RAIN"],
        hours: 1,
      }),
    ).rejects.toThrow("Invalid wxtypes entry");
    await expect(
      client.weatherByDistance({
        latitude: 0,
        longitude: 0,
        distance: 100,
        wxtypes: ["VIS"],
        hours: 25,
      }),
    ).rejects.toThrow("between 1 and 24");
  });

  test("rejects malformed geometry and non-http base URLs", async () => {
    const mock = createMockFetch([{ body: FOUND }]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.venuesByPolygon({ poly: { coordinates: [] } })).rejects.toThrow(
      "GeoJSON type",
    );
    await expect(
      client.venuesByRoute({ route: { type: "LineString\r\nX-Evil: 1", coordinates: [] } }),
    ).rejects.toThrow("forbidden characters");

    const bad = new DFlightClient({ baseUrl: "ftp://example.test", fetch: mock.fetch });
    await expect(bad.venuesByDistance({ latitude: 0, longitude: 0, distance: 1 })).rejects.toThrow(
      "Unsupported protocol",
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = createMockFetch([{ body: FOUND }]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-api-key": "a\r\nb" } });

    await expect(
      client.venuesByDistance({ latitude: 0, longitude: 0, distance: 1 }),
    ).rejects.toThrow("CRLF");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("resilience", () => {
  test("retries 503 responses and then succeeds", async () => {
    const mock = createMockFetch([
      { status: 503, body: { detail: "unavailable" } },
      { body: FOUND },
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const result = await client.aerodromesByDistance({
      latitude: 1,
      longitude: 1,
      distance: 100,
    });

    expect(result.found.type).toBe("FeatureCollection");
    expect(mock.calls).toHaveLength(2);
  });

  test("honours Retry-After on 429 before succeeding", async () => {
    const mock = createMockFetch([
      { status: 429, headers: { "Retry-After": "0" }, body: { detail: "slow down" } },
      { body: FOUND },
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });

    const result = await client.venuesByDistance({ latitude: 0, longitude: 0, distance: 5 });

    expect(result.found.features).toHaveLength(1);
    expect(mock.calls).toHaveLength(2);
  });

  test("surfaces 422 validation failures as ApiError with parsed body", async () => {
    const validation = {
      detail: [{ loc: ["body", "distance"], msg: "value is not a valid number", type: "type_error" }],
    };
    const mock = createMockFetch([{ status: 422, body: validation }]);
    const client = createClient({ fetch: mock.fetch, maxRetries: 0 });

    const failure = client.obstaclesByDistance({ latitude: 0, longitude: 0, distance: 10 });

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 422, body: validation });
  });

  test("aborts a hanging request after the timeout", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(
      client.venuesByDistance({ latitude: 0, longitude: 0, distance: 1 }),
    ).rejects.toThrow("aborted");
  });
});

describe("MCP tools", () => {
  test("MCP_TOOLS exposes all 24 endpoints with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(24);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => tool.path)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => endpoint.path),
    );
    expect(DistanceInput.safeParse({ latitude: 0, longitude: 0, distance: 1 }).success).toBe(true);
    expect(
      DistanceInput.safeParse({ latitude: 0, longitude: 0, distance: 1, extra: true }).success,
    ).toBe(false);
    expect(
      WxDistanceInput.safeParse({
        latitude: 0,
        longitude: 0,
        distance: 1,
        wxtypes: ["VIS"],
        hours: 2,
      }).success,
    ).toBe(true);
  });

  test("every tool handler reaches its documented endpoint", async () => {
    const mock = createMockFetch([{ body: FOUND }]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const distance = { latitude: 1, longitude: 2, distance: 3 };
    const polygon = { poly: POLYGON };
    const route = { route: ROUTE };
    const wx = { wxtypes: ["VIS"], hours: 1 };

    for (const tool of tools) {
      if (tool.path.startsWith("/us/v1/airspace/")) {
        const base = tool.path.endsWith("distance-query") ? distance : tool.path.endsWith("polygon-query") ? polygon : route;
        await tool.handler({ ...base, asptypes: ["CAS"] });
      } else if (tool.path.startsWith("/us/v1/wx-forecast/")) {
        const base = tool.path.endsWith("distance-query") ? distance : tool.path.endsWith("polygon-query") ? polygon : route;
        await tool.handler({ ...base, ...wx });
      } else if (tool.path.endsWith("distance-query")) {
        await tool.handler(distance);
      } else if (tool.path.endsWith("polygon-query")) {
        await tool.handler(polygon);
      } else {
        await tool.handler(route);
      }
    }

    expect(mock.calls.map((call) => new URL(call.url).pathname)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => endpoint.path),
    );
  });

  test("findTool locates tools by name and rejects unknown names", () => {
    expect(findTool("aerodromes_by_distance")?.operationId).toBe(
      "aerodromes_by_distance_us_v1_aerodromes_distance_query_post",
    );
    expect(findTool("weather_by_route")?.method).toBe("POST");
    expect(findTool("missing_tool")).toBeUndefined();
    expect(() => DistanceInput.parse({ latitude: 0, longitude: 0, distance: 1, x: 1 })).toThrow();
  });
});
