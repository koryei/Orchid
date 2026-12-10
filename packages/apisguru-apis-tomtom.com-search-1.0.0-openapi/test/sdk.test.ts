import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SEARCH_PAYLOAD = {
  summary: { query: "pizza", numResults: 1, totalResults: 1 },
  results: [{ id: "poi-1", poi: { name: "Pizza Place" }, position: { lat: 52.37, lon: 4.89 } }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(19);
    expect(keys).toContain("GET /search/{versionNumber}/search/{query}.{ext}");
    expect(keys).toContain("POST /search/{versionNumber}/geometryFilter.{ext}");
    expect(keys).toContain("GET /search/{versionNumber}/routedSearch/{query}/{position}/{heading}.{ext}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(19);
  });
});

describe("OrchidClient", () => {
  test("fuzzySearch fills path parameters and forwards search query params", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch, apiKey: "test-key" });
    const result = await client.fuzzySearch("pizza", {
      limit: 5,
      countrySet: "NL",
      lat: 52.37,
      lon: 4.89,
      view: "Unified",
    });
    expect(result.results?.[0]?.poi?.name).toBe("Pizza Place");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/2/search/pizza.json");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("countrySet")).toBe("NL");
    expect(url.searchParams.get("lat")).toBe("52.37");
    expect(url.searchParams.get("view")).toBe("Unified");
    expect(url.searchParams.get("key")).toBe("test-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("categorySearch honours a custom versionNumber and ext", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = createClient({ fetch });
    await client.categorySearch("restaurant", { versionNumber: 2, ext: "jsonp", typeahead: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/2/categorySearch/restaurant.jsonp");
    expect(url.searchParams.get("typeahead")).toBe("true");
    expect(url.searchParams.get("versionNumber")).toBeNull();
    expect(url.searchParams.get("ext")).toBeNull();
  });

  test("nearbySearch keeps the empty segment of the path template", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await client.nearbySearch({ lat: 37.337, lon: -121.89, radius: 5000, ofs: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/2/nearbySearch/.json");
    expect(url.searchParams.get("lat")).toBe("37.337");
    expect(url.searchParams.get("lon")).toBe("-121.89");
    expect(url.searchParams.get("radius")).toBe("5000");
    expect(url.searchParams.get("ofs")).toBe("0");
  });

  test("geometryFilterPost sends a JSON body with Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const body = {
      geometryList: [{ type: "CIRCLE", position: "52.37,4.89", radius: 100 }],
      poiList: [{ poi: { name: "Museum" }, position: { lat: 52.37, lon: 4.89 } }],
    };
    await client.geometryFilterPost(body, { ext: "json" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("routedSearch encodes position and heading path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await client.routedSearch("gas", "37.8328,-122.27669", 90, { multiplier: 3, routingTimeout: 2500 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/2/routedSearch/gas/37.8328%2C-122.27669/90.json");
    expect(url.searchParams.get("multiplier")).toBe("3");
    expect(url.searchParams.get("routingTimeout")).toBe("2500");
    expect(url.searchParams.get("heading")).toBeNull();
  });

  test("reverseGeocode maps position and optional flags", async () => {
    const payload = { addresses: [{ position: "52.37,4.89", roadUse: ["LocalStreet"] }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.reverseGeocode("52.37,4.89", {
      returnSpeedLimit: true,
      heading: 45,
      radius: 500,
      number: "12",
      roadUse: "LocalStreet",
      language: "en-GB",
    });
    expect(result.addresses?.[0]?.roadUse).toEqual(["LocalStreet"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/2/reverseGeocode/52.37%2C4.89.json");
    expect(url.searchParams.get("returnSpeedLimit")).toBe("true");
    expect(url.searchParams.get("heading")).toBe("45");
    expect(url.searchParams.get("radius")).toBe("500");
    expect(url.searchParams.get("number")).toBe("12");
    expect(url.searchParams.get("roadUse")).toBe("LocalStreet");
    expect(url.searchParams.get("language")).toBe("en-GB");
  });

  test("searchAlongRoute posts the route and requires maxDetourTime", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const route = {
      points: [
        { lat: 52.37, lon: 4.89 },
        { lat: 52.38, lon: 4.9 },
      ],
    };
    await client.searchAlongRoute("pizza", { route }, { maxDetourTime: 1200, limit: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/2/searchAlongRoute/pizza.json");
    expect(url.searchParams.get("maxDetourTime")).toBe("1200");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ route });
  });

  test("structuredGeocode forwards structured address fields", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await client.structuredGeocode({
      countryCode: "NL",
      municipality: "Amsterdam",
      streetName: "Damrak",
      streetNumber: "1",
      postalCode: "1012 LG",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/2/structuredGeocode.json");
    expect(url.searchParams.get("countryCode")).toBe("NL");
    expect(url.searchParams.get("municipality")).toBe("Amsterdam");
    expect(url.searchParams.get("streetName")).toBe("Damrak");
    expect(url.searchParams.get("postalCode")).toBe("1012 LG");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await client.poiSearch("pizza", { limit: undefined, countrySet: "", language: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SEARCH_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fuzzySearch("pizza")).resolves.toEqual(SEARCH_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fuzzySearch("pizza").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.geocode("(")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.poiSearch("pizza")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.fuzzySearch("pizza", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and cross-origin URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/search/2/search/pizza.json")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://api.tomtom.com" });
    expect(() => httpsClient.buildUrl("//evil.test/search")).toThrow("URL origin mismatch");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SEARCH_PAYLOAD));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.fuzzySearch("pizza")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toContain(
      "POST /search/{versionNumber}/searchAlongRoute/{query}.{ext}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("fuzzy_search handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fuzzy_search");
    if (!tool) {
      throw new Error("fuzzy_search tool missing");
    }
    const result = await tool.handler({ query: "pizza", limit: 3 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SEARCH_PAYLOAD);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/search/2/search/pizza.json");
    expect(url.searchParams.get("limit")).toBe("3");
  });

  test("nearby_search validates input and requires lat and lon", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("nearby_search", { lat: 200, lon: 4 });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("nearby_search", { lat: 52.37 });
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("nearby_search", { lat: 52.37, lon: 4.89, radius: 250 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("radius")).toBe("250");
  });

  test("geometry_filter_post handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(SEARCH_PAYLOAD));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("geometry_filter_post", {
      geometryList: [{ type: "POLYGON", vertices: ["1,2", "3,4"] }],
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      geometryList: [{ type: "POLYGON", vertices: ["1,2", "3,4"] }],
    });
  });

  test("fuzzy_search handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("fuzzy_search", { query: "pizza" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("structured_geocode requires a country code and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(SEARCH_PAYLOAD));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("structured_geocode", { municipality: "Amsterdam" });
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });
});
