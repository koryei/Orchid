import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CorsPath,
  type FetchLike,
} from "../src/client";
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

const GET_PATHS = [
  "/airports",
  "/cities/findcitiesfromlatlong",
  "/cities/findcitiesfromtext",
  "/cities/significant",
  "/continents",
  "/countries",
  "/distance",
  "/elevation",
  "/pong",
  "/sun_positions",
  "/timezone",
];

const CORS_PATHS: readonly CorsPath[] = [
  "/airports",
  "/cities/findcitiesfromlatlong",
  "/cities/findcitiesfromtext",
  "/cities/significant",
  "/continents",
  "/countries",
  "/distance",
  "/elevation",
  "/sun_positions",
  "/timezone",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(21);
    expect(keys.filter((key) => key.startsWith("GET "))).toEqual(GET_PATHS.map((p) => `GET ${p}`));
    expect(keys.filter((key) => key.startsWith("OPTIONS "))).toEqual(
      CORS_PATHS.map((p) => `OPTIONS ${p}`)
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getAirport serialises language, location and boolean filters", async () => {
    const payload = { status: "ok", count: 1, data: [{ iatacode: "LHR" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getAirport({
      language: "en",
      location: "LHR",
      radius: 50,
      countrycode: "GB",
      topAirports: true,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://api.mon-voyage-pas-cher.com");
    expect(url.pathname).toBe("/airports");
    expect(url.searchParams.get("language")).toBe("en");
    expect(url.searchParams.get("location")).toBe("LHR");
    expect(url.searchParams.get("radius")).toBe("50");
    expect(url.searchParams.get("countrycode")).toBe("GB");
    expect(url.searchParams.get("top_airports")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCountries sends the x-api-key header and omits undefined params", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok", data: [] }));
    const client = createClient({ fetch, apiKey: "secret-key" });
    await client.getCountries({ language: "fr" });
    expect(calls[0]?.headers.get("x-api-key")).toBe("secret-key");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/countries");
    expect(url.searchParams.has("countrycode")).toBe(false);
  });

  test("getCities forwards paging and sorting", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getCities({
      language: "es",
      location: "45.4478988,3.23456",
      limit: 10,
      offset: 5,
      sort: "population,desc",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/cities/findcitiesfromlatlong");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(url.searchParams.get("sort")).toBe("population,desc");
  });

  test("getAutocomplete and getSignificantCities hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.getAutocomplete({ q: "Pari", language: "fr" });
    await client.getSignificantCities({ language: "en", pourcent: 1.5, countrycode: "FR" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/cities/findcitiesfromtext");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("q")).toBe("Pari");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/cities/significant");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("pourcent")).toBe("1.5");
  });

  test("getContinents, getDistance, getElevation, getSun and getTimezone reach their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok" }));
    const client = new OrchidClient({ fetch });
    await client.getContinents({ language: "de", continentcode: "EU" });
    await client.getDistance({ locationA: "LHR", locationB: "10,20", unit: "miles" });
    await client.getElevation({ locations: "67.85572,20.22513|27.85572,20.22513" });
    await client.getSun({ location: "LHR", date: "2017-07-21" });
    await client.getTimezone({ location: "45.8326307,6.8650517" });
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/continents",
      "/distance",
      "/elevation",
      "/sun_positions",
      "/timezone",
    ]);
    const distance = new URL(calls[1]?.url ?? "");
    expect(distance.searchParams.get("locationA")).toBe("LHR");
    expect(distance.searchParams.get("locationB")).toBe("10,20");
    expect(distance.searchParams.get("unit")).toBe("miles");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("locations")).toBe(
      "67.85572,20.22513|27.85572,20.22513"
    );
    expect(new URL(calls[3]?.url ?? "").searchParams.get("date")).toBe("2017-07-21");
  });

  test("getPing decodes the pong payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok", data: "pong" }));
    const client = new OrchidClient({ fetch });
    const result = await client.getPing();
    expect(result.data).toBe("pong");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/pong");
  });

  test("getCorsPreflight issues OPTIONS and exposes CORS headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response("", {
        status: 200,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "*",
          "Access-Control-Allow-Headers": "Content-Type,X-Amz-Date,Authorization,X-Api-Key",
        },
      })
    );
    const client = new OrchidClient({ fetch });
    const cors = await client.getCorsPreflight("/countries");
    expect(calls[0]?.method).toBe("OPTIONS");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/countries");
    expect(cors).toEqual({
      status: 200,
      allowOrigin: "*",
      allowMethods: "*",
      allowHeaders: "Content-Type,X-Amz-Date,Authorization,X-Api-Key",
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ data: "pong" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPing()).resolves.toEqual({ data: "pong" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPing().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCountries({ language: "en" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPing()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPing({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/pong")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nInjected: 1" } });
    await expect(client.getPing()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("required query parameters are enforced by the schemas", () => {
    const airports = MCP_TOOLS.find((tool) => tool.name === "get_airport");
    const cities = MCP_TOOLS.find((tool) => tool.name === "get_cities");
    if (!airports || !cities) {
      throw new Error("expected tools missing");
    }
    expect(airports.inputSchema.safeParse({}).success).toBe(false);
    expect(airports.inputSchema.safeParse({ language: "en" }).success).toBe(true);
    expect(airports.inputSchema.safeParse({ language: "it" }).success).toBe(false);
    expect(cities.inputSchema.safeParse({ language: "fr", location: "not-a-point" }).success).toBe(
      false
    );
    expect(cities.inputSchema.safeParse({ language: "fr", limit: 51 }).success).toBe(false);
  });

  test("get_ping handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: "ok", data: "pong" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_ping");
    if (!tool) {
      throw new Error("get_ping tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"ok","data":"pong"}');
  });

  test("get_countries handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_countries", { language: "english" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_countries", { language: "en" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("every tool handler performs a real request against the mock server", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok", data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const inputs: Record<string, unknown> = {
      get_airport: { language: "en", location: "LHR" },
      get_cities: { language: "en", location: "1,2" },
      get_autocomplete: { q: "Par", language: "en" },
      get_significant_cities: { language: "en" },
      get_continents: { language: "en" },
      get_countries: { language: "en" },
      get_distance: { locationA: "LHR", locationB: "CDG" },
      get_elevation: { locations: "1,2" },
      get_ping: {},
      get_sun: { location: "LHR" },
      get_timezone: { location: "LHR" },
    };
    for (const tool of server.tools) {
      const result = await server.callTool(tool.name, inputs[tool.name] ?? {});
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(server.tools.length);
    expect(calls.filter((call) => call.method === "OPTIONS")).toHaveLength(CORS_PATHS.length);
    expect(server.listTools()).toHaveLength(21);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
