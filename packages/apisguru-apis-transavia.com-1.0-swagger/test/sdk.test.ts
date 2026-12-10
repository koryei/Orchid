import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const AMS = {
  id: "AMS",
  name: "Amsterdam Airport Schiphol",
  city: "Amsterdam",
  country: { code: "NL", name: "Netherlands" },
  geoCoordinates: { latitude: 52.31, longitude: 4.76 },
  self: { href: "https://api.transavia.com/v2/airports/AMS" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /",
      "GET /countrycode/{countryCode}",
      "GET /nearest",
      "GET /nearest/{id}",
      "GET /{id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAirports hits the root path and sends the apikey header", async () => {
    const { fetch, calls } = mockFetch(() => json([AMS]));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const airports = await client.listAirports();
    expect(airports).toEqual([AMS]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.transavia.com/v2/airports/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("apikey")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAirportsByCountryCode encodes the path segment", async () => {
    const { fetch, calls } = mockFetch(() => json([AMS]));
    const client = createClient({ fetch });
    await client.listAirportsByCountryCode({ countryCode: "NL,BE" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/airports/countrycode/NL%2CBE");
  });

  test("findNearestAirports forwards geo query parameters", async () => {
    const nearest = [{ ...AMS, distanceInKm: 12 }];
    const { fetch, calls } = mockFetch(() => json(nearest));
    const client = new OrchidClient({ fetch, subscriptionKey: "sub-key" });
    const result = await client.findNearestAirports({
      latitude: 52.3,
      longitude: 4.7,
      maxDistanceInKm: 100,
      limit: 5,
    });
    expect(result).toEqual(nearest);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/airports/nearest");
    expect(url.searchParams.get("latitude")).toBe("52.3");
    expect(url.searchParams.get("longitude")).toBe("4.7");
    expect(url.searchParams.get("maxDistanceInKm")).toBe("100");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("subscription-key")).toBe("sub-key");
  });

  test("findNearestAirportsById builds the id path and omits empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.findNearestAirportsById({ id: "AMS", limit: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/airports/nearest/AMS");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.has("maxDistanceInKm")).toBe(false);
  });

  test("getAirport returns the details payload", async () => {
    const details = { ...AMS, inboundRoutes: { href: "x" }, outboundRoutes: { href: "y" } };
    const { fetch, calls } = mockFetch(() => json(details));
    const client = new OrchidClient({ fetch });
    const airport = await client.getAirport({ id: "AMS" });
    expect(airport).toEqual(details);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/airports/AMS");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorMessages: ["slow down"] }, 429, { "Retry-After": "0" }) : json([AMS])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAirports()).resolves.toEqual([AMS]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorMessage: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAirports().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorMessage: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorMessages: ["bad key"] }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAirport({ id: "AMS" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns plain text bodies verbatim", async () => {
    const { fetch } = mockFetch(() => new Response("plain text", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const body: unknown = await client.listAirports();
    expect(body).toBe("plain text");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAirports({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
    await expect(client.getAirport({ id: "" })).rejects.toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.listAirports()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /",
      "GET /countrycode/{countryCode}",
      "GET /nearest",
      "GET /nearest/{id}",
      "GET /{id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_airports handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([AMS]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_airports");
    if (!tool) {
      throw new Error("list_airports tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual([AMS]);
  });

  test("get_airport handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorMessages: ["bad key"] }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_airport", { id: "A" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_airport", { id: "AMS" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("country code and nearest tools reach the expected endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("list_airports_by_country_code", { countryCode: "NL" });
    await server.callTool("find_nearest_airports", { latitude: 1, longitude: 2 });
    await server.callTool("find_nearest_airports_by_id", { id: "AMS" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v2/airports/countrycode/NL",
      "/v2/airports/nearest",
      "/v2/airports/nearest/AMS",
    ]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
