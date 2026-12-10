import { describe, expect, test } from "bun:test";
import { ApiError, MeteosourceClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /air_quality",
      "GET /find_places",
      "GET /find_places_prefix",
      "GET /map",
      "GET /nearest_place",
      "GET /point",
      "GET /time_machine",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("MeteosourceClient", () => {
  test("findPlaces forwards text and language and hits the right path", async () => {
    const payload = [{ name: "London", place_id: "london", country: "United Kingdom", lat: "51.5N" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new MeteosourceClient({ fetch });
    const places = await client.findPlaces({ text: "London", language: "en" });
    expect(places).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.meteosource.com");
    expect(url.pathname).toBe("/api/v1/premium/find_places");
    expect(url.searchParams.get("text")).toBe("London");
    expect(url.searchParams.get("language")).toBe("en");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("findPlacesPrefix uses the prefix endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.findPlacesPrefix({ text: "Lon" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/premium/find_places_prefix");
    expect(url.searchParams.get("text")).toBe("Lon");
    expect(url.searchParams.has("language")).toBe(false);
  });

  test("nearestPlace requires coordinates and sends both", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "Prague", place_id: "prague" }));
    const client = new MeteosourceClient({ fetch });
    const place = await client.nearestPlace({ lat: "50.1N", lon: "14.4E" });
    expect(place.place_id).toBe("prague");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/premium/nearest_place");
    expect(url.searchParams.get("lat")).toBe("50.1N");
    expect(url.searchParams.get("lon")).toBe("14.4E");
  });

  test("point forwards sections, timezone, units and omits undefined params", async () => {
    const payload = { lat: "51.5N", lon: "0.1W", elevation: 14, units: "metric" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new MeteosourceClient({ fetch });
    const result = await client.point({
      place_id: "london",
      sections: "current,hourly",
      timezone: "Europe/London",
      units: "uk",
    });
    expect(result.units).toBe("metric");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("place_id")).toBe("london");
    expect(url.searchParams.get("sections")).toBe("current,hourly");
    expect(url.searchParams.get("timezone")).toBe("Europe/London");
    expect(url.searchParams.get("units")).toBe("uk");
    expect(url.searchParams.has("lat")).toBe(false);
    expect(url.searchParams.has("lon")).toBe(false);
  });

  test("airQuality and timeMachine send their documented query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new MeteosourceClient({ fetch });
    await client.airQuality({ lat: "50N", lon: "14E", timezone: "UTC" });
    await client.timeMachine({ place_id: "prague", date: "2021-08-24", units: "metric" });
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.pathname).toBe("/api/v1/premium/air_quality");
    expect(first.searchParams.get("lat")).toBe("50N");
    expect(first.searchParams.get("timezone")).toBe("UTC");
    expect(second.pathname).toBe("/api/v1/premium/time_machine");
    expect(second.searchParams.get("place_id")).toBe("prague");
    expect(second.searchParams.get("date")).toBe("2021-08-24");
    expect(second.searchParams.get("units")).toBe("metric");
  });

  test("map returns raw PNG bytes", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71]);
    const { fetch, calls } = mockFetch(
      () => new Response(bytes, { status: 200, headers: { "Content-Type": "image/png" } })
    );
    const client = new MeteosourceClient({ fetch });
    const png = await client.map({ variable: "temperature", datetime: "+1hours", tile_x: 1, tile_y: 2, tile_zoom: 3 });
    expect(Array.from(png)).toEqual([137, 80, 78, 71]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("variable")).toBe("temperature");
    expect(url.searchParams.get("datetime")).toBe("+1hours");
    expect(url.searchParams.get("tile_x")).toBe("1");
    expect(url.searchParams.get("tile_zoom")).toBe("3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json([{ name: "London" }])
    );
    const client = new MeteosourceClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.findPlaces({ text: "London" })).resolves.toEqual([{ name: "London" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new MeteosourceClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.point().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "Invalid API key" }, 403));
    const client = new MeteosourceClient({ fetch, maxRetries: 3 });
    await expect(client.point({ place_id: "london" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MeteosourceClient({ fetch, maxRetries: 0 });
    await expect(client.findPlaces({ text: "x" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MeteosourceClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.point({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new MeteosourceClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/point")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new MeteosourceClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.point()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /air_quality",
      "GET /find_places",
      "GET /find_places_prefix",
      "GET /map",
      "GET /nearest_place",
      "GET /point",
      "GET /time_machine",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("find_places handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ name: "London" }]));
    const tools = createMcpTools(new MeteosourceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "find_places");
    if (!tool) {
      throw new Error("find_places tool missing");
    }
    const result = await tool.handler({ text: "London" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"name\":\"London\"}]");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("text")).toBe("London");
  });

  test("get_point_forecast validates input and forwards sections", async () => {
    const { fetch, calls } = mockFetch(() => json({ lat: "51.5N", units: "metric" }));
    const server = createMcpServer(new MeteosourceClient({ fetch }));
    const invalid = await server.callTool("get_point_forecast", { sections: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_point_forecast", { place_id: "london", sections: "current" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("sections")).toBe("current");
    expect(url.searchParams.get("place_id")).toBe("london");
  });

  test("get_weather_map returns base64 PNG metadata", async () => {
    const { fetch } = mockFetch(
      () => new Response(new Uint8Array([137, 80, 78, 71]), { status: 200, headers: { "Content-Type": "image/png" } })
    );
    const server = createMcpServer(new MeteosourceClient({ fetch }));
    const result = await server.callTool("get_weather_map", { variable: "clouds", datetime: "+1hours" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { byteLength: number; contentType: string };
    expect(payload.contentType).toBe("image/png");
    expect(payload.byteLength).toBe(4);
  });

  test("get_nearest_place handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "boom" }, 500));
    const server = createMcpServer(new MeteosourceClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_nearest_place", { lat: "50N", lon: "14E" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new MeteosourceClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
