import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PointsOfInterestClient,
  SDK_ENDPOINTS,
  createClient,
  type Location,
} from "../src/client.js";
import {
  GetPointOfInterestInput,
  GetPointsOfInterestBySquareInput,
  GetPointsOfInterestInput,
  MCP_TOOLS,
  createGetPointOfInterestTool,
  createGetPointsOfInterestBySquareTool,
  createGetPointsOfInterestTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const CASA_BATLLO: Location = {
  category: "SIGHTS",
  geoCode: { latitude: 41.39165, longitude: 2.164772 },
  id: "9CB40CB5D0",
  name: "Casa Batlló",
  rank: "1",
  self: {
    href: "https://test.api.amadeus.com/v1/reference-data/locations/pois/9CB40CB5D0",
    methods: ["GET"],
  },
  subType: "POINT_OF_INTEREST",
  tags: ["sightseeing", "museum"],
  type: "location",
};

const LA_PEPITA: Location = {
  category: "RESTAURANT",
  geoCode: { latitude: 41.397987, longitude: 2.161159 },
  id: "4690B83DCA",
  name: "La Pepita",
  rank: "30",
  subType: "POINT_OF_INTEREST",
  tags: ["restaurant", "tapas"],
  type: "location",
};

const POI_COLLECTION = {
  data: [CASA_BATLLO, LA_PEPITA],
  meta: {
    count: 120,
    links: {
      first: "https://test.api.amadeus.com/v1/reference-data/locations/pois?page[offset]=0",
      last: "https://test.api.amadeus.com/v1/reference-data/locations/pois?page[offset]=120",
      next: "https://test.api.amadeus.com/v1/reference-data/locations/pois?page[offset]=10",
      self: "https://test.api.amadeus.com/v1/reference-data/locations/pois",
    },
  },
};

const POI_SINGLE = { data: CASA_BATLLO };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/vnd.amadeus+json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/vnd.amadeus+json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({ url: String(input), method: init?.method ?? "GET", headers });
    return queue.shift() ?? jsonResponse({ errors: [{ status: 500 }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual([
      "GET /reference-data/locations/pois",
      "GET /reference-data/locations/pois/by-square",
      "GET /reference-data/locations/pois/{poisId}",
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort()).toEqual([
      "getPointOfInterest",
      "getPointsOfInterest",
      "getPointsOfInterestBySquare",
    ]);
  });

  test("MCP_TOOLS covers every OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(3);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual([
      "GET /reference-data/locations/pois",
      "GET /reference-data/locations/pois/by-square",
      "GET /reference-data/locations/pois/{poisId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length > 0).toBe(true);
    }
    expect(findTool("get_points_of_interest")?.operationId).toBe("getPointsOfInterest");
    expect(findTool("get_points_of_interest_by_square")?.operationId).toBe("getPointsOfInterestBySquare");
    expect(findTool("get_point_of_interest")?.operationId).toBe("getPointOfInterest");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("PointsOfInterestClient", () => {
  test("getPointsOfInterest sends coordinates, radius, paging and auth headers", async () => {
    const mock = makeFetch([jsonResponse(POI_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getPointsOfInterest({
      latitude: 41.397158,
      longitude: 2.160873,
      radius: 2,
      pageLimit: 10,
      pageOffset: 0,
      categories: ["SIGHTS", "RESTAURANT"],
    });

    expect(result.meta?.count).toBe(120);
    expect(result.data[0]?.id).toBe("9CB40CB5D0");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/reference-data/locations/pois");
    expect(url.searchParams.get("latitude")).toBe("41.397158");
    expect(url.searchParams.get("longitude")).toBe("2.160873");
    expect(url.searchParams.get("radius")).toBe("2");
    expect(url.searchParams.get("page[limit]")).toBe("10");
    expect(url.searchParams.get("page[offset]")).toBe("0");
    expect(url.searchParams.get("categories")).toBe("SIGHTS,RESTAURANT");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getPointsOfInterest omits optional query parameters when unset", async () => {
    const mock = makeFetch([jsonResponse(POI_COLLECTION)]);
    const client = new PointsOfInterestClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/v1",
    });
    await client.getPointsOfInterest({ latitude: 0, longitude: 0 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/locations/pois");
    expect(url.searchParams.get("latitude")).toBe("0");
    expect(url.searchParams.has("radius")).toBe(false);
    expect(url.searchParams.has("page[limit]")).toBe(false);
    expect(url.searchParams.has("categories")).toBe(false);
  });

  test("getPointsOfInterest rejects out-of-range coordinates and radius", async () => {
    const mock = makeFetch([jsonResponse(POI_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getPointsOfInterest({ latitude: 200, longitude: 0 })).rejects.toThrow(
      "latitude must be between -90 and 90"
    );
    await expect(client.getPointsOfInterest({ latitude: 0, longitude: -400 })).rejects.toThrow(
      "longitude must be between -180 and 180"
    );
    await expect(
      client.getPointsOfInterest({ latitude: 0, longitude: 0, radius: 21 })
    ).rejects.toThrow("radius must be an integer between 0 and 20");
    expect(mock.calls.length).toBe(0);
  });

  test("getPointsOfInterestBySquare sends the bounding box", async () => {
    const mock = makeFetch([jsonResponse(POI_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getPointsOfInterestBySquare({
      north: 41.397158,
      west: 2.160873,
      south: 41.394582,
      east: 2.177181,
      pageLimit: 5,
    });

    expect(result.data.length).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/locations/pois/by-square");
    expect(url.searchParams.get("north")).toBe("41.397158");
    expect(url.searchParams.get("west")).toBe("2.160873");
    expect(url.searchParams.get("south")).toBe("41.394582");
    expect(url.searchParams.get("east")).toBe("2.177181");
    expect(url.searchParams.get("page[limit]")).toBe("5");
  });

  test("getPointOfInterest resolves the path parameter", async () => {
    const mock = makeFetch([jsonResponse(POI_SINGLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getPointOfInterest("9CB40CB5D0");

    expect(result.data.name).toBe("Casa Batlló");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/locations/pois/9CB40CB5D0");
  });

  test("getPointOfInterest rejects unsafe path parameters", async () => {
    const mock = makeFetch([jsonResponse(POI_SINGLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getPointOfInterest("../../etc/passwd")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getPointOfInterest("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, {
        "Retry-After": "0",
      }),
      jsonResponse(POI_COLLECTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getPointsOfInterest({ latitude: 1, longitude: 1 });

    expect(result.data.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(POI_COLLECTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getPointsOfInterestBySquare({
      north: 1,
      west: 1,
      south: 0,
      east: 0,
    });

    expect(result.meta?.count).toBe(120);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 404 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 1797, status: 404, title: "NOT FOUND" }] }, 404),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getPointOfInterest("UNKNOWN1");
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(404);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPointOfInterest("9CB40CB5D0")).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getPointsOfInterest({ latitude: 1, longitude: 1 })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(POI_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getPointsOfInterest({ latitude: 1, longitude: 1 })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(POI_COLLECTION)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getPointsOfInterest({ latitude: 1, longitude: 1 })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_points_of_interest handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(POI_COLLECTION)]);
    const tool = createGetPointsOfInterestTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      latitude: 41.397158,
      longitude: 2.160873,
      categories: ["SIGHTS"],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data[1]?.name).toBe("La Pepita");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("categories")).toBe("SIGHTS");
  });

  test("get_points_of_interest_by_square handler calls the by-square endpoint", async () => {
    const mock = makeFetch([jsonResponse(POI_COLLECTION)]);
    const tool = createGetPointsOfInterestBySquareTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      north: 41.4,
      west: 2.1,
      south: 41.3,
      east: 2.2,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.meta?.count).toBe(120);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/locations/pois/by-square");
  });

  test("get_point_of_interest handler calls the by-id endpoint", async () => {
    const mock = makeFetch([jsonResponse(POI_SINGLE)]);
    const tool = createGetPointOfInterestTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ poisId: "9CB40CB5D0" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data.category).toBe("SIGHTS");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/reference-data/locations/pois/9CB40CB5D0");
  });

  test("schemas reject invalid, out-of-range and unknown input", () => {
    expect(GetPointsOfInterestInput.safeParse({ latitude: 91, longitude: 0 }).success).toBe(false);
    expect(GetPointsOfInterestInput.safeParse({ latitude: 0, longitude: 181 }).success).toBe(false);
    expect(
      GetPointsOfInterestInput.safeParse({ latitude: 0, longitude: 0, radius: 25 }).success
    ).toBe(false);
    expect(
      GetPointsOfInterestInput.safeParse({ latitude: 0, longitude: 0, categories: ["HOTEL"] }).success
    ).toBe(false);
    expect(GetPointsOfInterestInput.safeParse({ latitude: 0, longitude: 0, extra: 1 }).success).toBe(
      false
    );
    expect(GetPointsOfInterestInput.safeParse({ latitude: 0, longitude: 0 }).success).toBe(true);

    expect(
      GetPointsOfInterestBySquareInput.safeParse({ north: 1, west: 1, south: 0, east: 0 }).success
    ).toBe(true);
    expect(
      GetPointsOfInterestBySquareInput.safeParse({ north: 1, west: 1, south: 0 }).success
    ).toBe(false);

    expect(GetPointOfInterestInput.safeParse({ poisId: "9CB40CB5D0" }).success).toBe(true);
    expect(GetPointOfInterestInput.safeParse({ poisId: "" }).success).toBe(false);
    expect(GetPointOfInterestInput.safeParse({ poisId: "a/b" }).success).toBe(false);
  });
});
