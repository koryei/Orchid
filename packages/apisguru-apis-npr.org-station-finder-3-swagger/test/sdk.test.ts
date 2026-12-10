import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StationDocument,
  type StationListDocument,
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

const stationAttributes = {
  orgId: "123",
  guid: "0123456789abcdef0123456789abcdef",
  brand: {
    name: "WBUR",
    tagline: "Boston's NPR News Station",
    marketCity: "Boston",
    marketState: "MA",
  },
  eligibility: { nprOne: true, format: "Public Radio", musicOnly: false, status: "1" },
  network: { currentOrgId: "123", usesInheritance: false },
};

const stationDocument: StationDocument = {
  version: "1.0",
  href: "https://station.api.npr.org/v3/stations/123",
  attributes: stationAttributes,
  items: [],
  links: { brand: [{ href: "https://www.wbur.org", "content-type": "text/html", rel: "homepage" }] },
  errors: [],
};

const stationListDocument: StationListDocument = {
  version: "1.0",
  href: "https://station.api.npr.org/v3/stations?city=Boston&state=MA",
  attributes: { city: "Boston", state: "MA" },
  items: [stationDocument],
  links: {},
  errors: [],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v3/stations",
      "GET /v3/stations/{stationId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchStations sends city/state query params and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(stationListDocument));
    const client = new OrchidClient({ fetch, accessToken: "client-token" });
    const result = await client.searchStations({ city: "Boston", state: "MA" });
    expect(result.items).toHaveLength(1);
    expect(result.attributes.city).toBe("Boston");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://station.api.npr.org");
    expect(url.pathname).toBe("/v3/stations");
    expect(url.searchParams.get("city")).toBe("Boston");
    expect(url.searchParams.get("state")).toBe("MA");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer client-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchStations forwards q, lat and lon and omits empty values", async () => {
    const { fetch, calls } = mockFetch(() => json(stationListDocument));
    const client = createClient({ fetch });
    await client.searchStations({ q: "WBUR", lat: 42.35, lon: -71.06, city: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("WBUR");
    expect(url.searchParams.get("lat")).toBe("42.35");
    expect(url.searchParams.get("lon")).toBe("-71.06");
    expect(url.searchParams.has("city")).toBe(false);
    expect(calls[0]?.headers.has("Authorization")).toBe(false);
  });

  test("getStationById interpolates the path parameter and allows per-call tokens", async () => {
    const { fetch, calls } = mockFetch(() => json(stationDocument));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getStationById(123, { accessToken: "call-token" });
    expect(result.attributes.brand.name).toBe("WBUR");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v3/stations/123");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer call-token");
  });

  test("getStationById rejects non-positive or non-integer IDs without a request", async () => {
    const { fetch, calls } = mockFetch(() => json(stationDocument));
    const client = new OrchidClient({ fetch });
    await expect(client.getStationById(0)).rejects.toThrow("positive integer");
    await expect(client.getStationById(1.5)).rejects.toThrow("positive integer");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ errors: [{ code: 429 }] }, 429, { "Retry-After": "0" })
        : json(stationDocument)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStationById(123)).resolves.toEqual(stationDocument);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: 503 }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchStations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: 503 }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: 401 }] }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getStationById(123)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchStations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.searchStations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v3/stations")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(stationDocument));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getStationById(123)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /v3/stations", "GET /v3/stations/{stationId}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_stations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(stationListDocument));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_stations");
    if (!tool) {
      throw new Error("search_stations tool missing");
    }
    const result = await tool.handler({ state: "MA" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(stationListDocument);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("state")).toBe("MA");
  });

  test("get_station_by_id handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: 404 }] }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_station_by_id", { stationId: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_station_by_id", { stationId: 123 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("station search schema enforces the documented state pattern", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "search_stations");
    if (!tool) {
      throw new Error("search_stations tool missing");
    }
    expect(tool.inputSchema.safeParse({ state: "Massachusetts" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ state: "MA", city: "Boston" }).success).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
