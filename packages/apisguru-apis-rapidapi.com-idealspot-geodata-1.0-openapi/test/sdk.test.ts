import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IdealSpotClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const sampleInsights = {
  data: [
    { description: "Median age and age brackets by gender.", id: "age", name: "Age", version: "v2" },
    {
      description: "Describes the occupations of residents in the trade area.",
      id: "occupation",
      name: "Occupation",
      version: "v2",
    },
  ],
};

const sampleOccupation = {
  data: {
    description: "Describes the occupations of residents in the trade area.",
    groups: ["White Collar", "Blue Collar"],
    id: "occupation",
    name: "Occupation",
    parameters: { category: [{ description: null, id: 2469, label: "White Collar", parent_id: null }] },
    periods: ["YR2020Q1"],
    slug: "occupation",
    version: "v2",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /data/insights",
      "GET /data/insights/{insight_id:}",
      "GET /data/insights/{insight_id:}/query",
      "GET /geometries/geometry",
      "GET /geometries/regions/intersecting/{latitude}/{longitude}",
      "GET /traffic/counts/{segment_id}",
      "GET /traffic/roads/nearest/{latitude}/{longitude}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("IdealSpotClient", () => {
  test("fetchAvailableInsights hits /data/insights with the RapidAPI headers", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleInsights));
    const client = new IdealSpotClient({ fetch, apiKey: "secret-key" });
    const result = await client.fetchAvailableInsights();
    expect(result.data?.map((entry) => entry.id)).toEqual(["age", "occupation"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://idealspot-geodata.p.rapidapi.com/api/v1/data/insights");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-RapidAPI-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("X-RapidAPI-Host")).toBe("idealspot-geodata.p.rapidapi.com");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("fetchInsightQueryParameters addresses the insight path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleOccupation));
    const client = createClient({ fetch });
    const described = await client.fetchInsightQueryParameters("occupation");
    expect(described.data?.periods).toEqual(["YR2020Q1"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/data/insights/occupation");
    await expect(client.fetchInsightQueryParameters("bad id")).rejects.toThrow("Invalid insight id");
  });

  test("queryInsightAtLocation repeats location[] and sets version and opt", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [{ data: [["1"]], location_index: 0 }] }));
    const client = new IdealSpotClient({ fetch });
    const result = await client.queryInsightAtLocation("occupation", {
      version: "v2",
      location: ['{"region_id":"78702"}', '{"region_id":"78704"}'],
      option: '{"data":{"category":[2469]}}',
    });
    expect(Array.isArray(result.data)).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/data/insights/occupation/query");
    expect(url.searchParams.getAll("location[]")).toEqual([
      '{"region_id":"78702"}',
      '{"region_id":"78704"}',
    ]);
    expect(url.searchParams.get("version")).toBe("v2");
    expect(url.searchParams.get("opt")).toBe('{"data":{"category":[2469]}}');
    await expect(
      client.queryInsightAtLocation("occupation", { version: "v2", location: [] })
    ).rejects.toThrow("At least one location is required");
  });

  test("fetchGeometries encodes every location query parameter", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ data: { type: "FeatureCollection", features: [] } })
    );
    const client = new IdealSpotClient({ fetch });
    const geometry = await client.fetchGeometries(['{"region_id":"78702","type":"region"}']);
    expect(geometry.data?.type).toBe("FeatureCollection");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/geometries/geometry");
    expect(url.searchParams.getAll("location[]")).toEqual(['{"region_id":"78702","type":"region"}']);
    await expect(client.fetchGeometries([])).rejects.toThrow("At least one location is required");
  });

  test("fetchAdministrativeRegions validates coordinates and builds the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new IdealSpotClient({ fetch });
    await client.fetchAdministrativeRegions(30.264757, -97.7356077);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/api/v1/geometries/regions/intersecting/30.264757/-97.7356077"
    );
    await expect(client.fetchAdministrativeRegions(91, 0)).rejects.toThrow("latitude out of range");
    await expect(client.fetchAdministrativeRegions(0, -181)).rejects.toThrow(
      "longitude out of range"
    );
  });

  test("vehicleTrafficCounts decodes the traffic payload", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        data: [
          {
            data: [[1, 2, 3]],
            metadata: { bearing: "W", columns: ["12:00am"], rows: ["Sun"], segment_id: "1595369397" },
            roadsegment: { coordinates: [[-97.7, 30.2]], type: "LineString" },
            stats: { aadt: 5843 },
          },
        ],
      })
    );
    const client = new IdealSpotClient({ fetch });
    const counts = await client.vehicleTrafficCounts(1595369397);
    expect(counts.data?.[0]?.stats?.aadt).toBe(5843);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/traffic/counts/1595369397");
    await expect(client.vehicleTrafficCounts(1.5)).rejects.toThrow("must be an integer");
  });

  test("fetchNearestRoadSegments forwards n and validates its range", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ data: { type: "FeatureCollection", crs: { type: "name" }, features: [] } })
    );
    const client = new IdealSpotClient({ fetch });
    const roads = await client.fetchNearestRoadSegments(30.264757, -97.7356077, 5);
    expect(roads.data?.type).toBe("FeatureCollection");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/traffic/roads/nearest/30.264757/-97.7356077");
    expect(url.searchParams.get("n")).toBe("5");
    await expect(client.fetchNearestRoadSegments(0, 0, 0)).rejects.toThrow("between 1 and 20");
    await expect(client.fetchNearestRoadSegments(0, 0, 21)).rejects.toThrow("between 1 and 20");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new IdealSpotClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.fetchInsightQueryParameters("a/b")).rejects.toThrow("Invalid insight id");
    expect(() => client.buildUrl("/data/insights/{insight_id:}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildUrl("/traffic/counts/{segment_id}", { segment_id: "../secret" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new IdealSpotClient({ baseUrl: "ftp://example.test" }).buildUrl("/data/insights")).toThrow(
      "Unsupported protocol"
    );
    const client = new IdealSpotClient({ baseUrl: "https://example.test/api/v1/" });
    expect(client.buildUrl("/data/insights").toString()).toBe("https://example.test/api/v1/data/insights");
    expect(client.buildUrl("/traffic/roads/nearest/{latitude}/{longitude}", { latitude: 1, longitude: 2 }, { n: 3 }).toString()).toBe(
      "https://example.test/api/v1/traffic/roads/nearest/1/2?n=3"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleInsights)
    );
    const client = new IdealSpotClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fetchAvailableInsights()).resolves.toEqual(sampleInsights);
    expect(calls).toHaveLength(2);
  });

  test("retries 502 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad gateway" }, 502));
    const client = new IdealSpotClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchAvailableInsights().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ message: "bad gateway" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new IdealSpotClient({ fetch, maxRetries: 3 });
    await expect(client.fetchInsightQueryParameters("age")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IdealSpotClient({ fetch, maxRetries: 0 });
    await expect(client.fetchAvailableInsights()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new IdealSpotClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.fetchAvailableInsights({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new IdealSpotClient({
      fetch: mockFetch(() => json(sampleInsights)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.fetchAvailableInsights()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("fetch_available_insights handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleInsights));
    const tools = createMcpTools(new IdealSpotClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_available_insights");
    if (!tool) {
      throw new Error("fetch_available_insights tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").data).toHaveLength(2);
  });

  test("query_insight_at_location validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new IdealSpotClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("query_insight_at_location", {
      insightId: "occupation",
      version: "v2",
      location: [],
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("query_insight_at_location", {
      insightId: "occupation",
      version: "v2",
      location: ['{"region_id":"78702"}'],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("traffic handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("/counts/")
        ? json({ data: [{ stats: { aadt: 10 } }] })
        : json({ data: { type: "FeatureCollection", features: [] } })
    );
    const server = createMcpServer(new IdealSpotClient({ fetch }));
    const counts = await server.callTool("vehicle_traffic_counts", { segmentId: 1595369397 });
    expect(counts.isError).toBeUndefined();
    expect(JSON.parse(counts.content[0]?.text ?? "{}").data[0].stats.aadt).toBe(10);
    const roads = await server.callTool("fetch_nearest_road_segments", {
      latitude: 30.264757,
      longitude: -97.7356077,
      n: 3,
    });
    expect(JSON.parse(roads.content[0]?.text ?? "{}").data.type).toBe("FeatureCollection");
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET"]);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new IdealSpotClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-rapidapi.com-idealspot-geodata-1.0-openapi");
    expect(server.version).toBe("1.0");
  });
});
