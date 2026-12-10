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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /addressparser/parse",
      "GET /fulltext/search",
      "GET /geocoding/geocode",
      "GET /geoloc/search",
      "GET /reversegeocoding/reversegeocode",
      "GET /street/find",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("addressParsing sends the address and optional flags to /addressparser/parse", async () => {
    const payload = { QTime: 3, numFound: 1, result: [{ city: "Paris" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.addressParsing({
      address: "10 rue de la Paix, Paris",
      country: "FR",
      standardize: true,
      format: "JSON",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/addressparser/parse");
    expect(url.searchParams.get("address")).toBe("10 rue de la Paix, Paris");
    expect(url.searchParams.get("country")).toBe("FR");
    expect(url.searchParams.get("standardize")).toBe("true");
    expect(url.searchParams.get("format")).toBe("JSON");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("fulltextSearch forwards required and optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ numFound: 0, result: [] }));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.fulltextSearch({
      q: "75001",
      allwordsrequired: true,
      lat: 48.85,
      lng: 2.35,
      radius: 5000,
      style: "SHORT",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/fulltext/search");
    expect(url.searchParams.get("q")).toBe("75001");
    expect(url.searchParams.get("allwordsrequired")).toBe("true");
    expect(url.searchParams.get("lat")).toBe("48.85");
    expect(url.searchParams.get("lng")).toBe("2.35");
    expect(url.searchParams.get("radius")).toBe("5000");
    expect(url.searchParams.get("style")).toBe("SHORT");
    expect(url.searchParams.get("api_key")).toBe("client-key");
  });

  test("geocode and reverseGeocode build distinct paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.geocode({ address: "Paris", country: "FR" });
    await client.reverseGeocode({ lat: 1, lng: 2 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/geocoding/geocode");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/reversegeocoding/reversegeocode");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("lat")).toBe("1");
  });

  test("geoloc and streetSearch forward numeric filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: [] }));
    const client = new OrchidClient({ fetch });
    await client.geoloc({ lat: 10, lng: 20, placetype: "city", distance: false });
    await client.streetSearch({ lat: 10, lng: 20, oneway: true, streettype: "residential" });
    const geolocUrl = new URL(calls[0]?.url ?? "");
    expect(geolocUrl.pathname).toBe("/geoloc/search");
    expect(geolocUrl.searchParams.get("placetype")).toBe("city");
    expect(geolocUrl.searchParams.get("distance")).toBe("false");
    const streetUrl = new URL(calls[1]?.url ?? "");
    expect(streetUrl.pathname).toBe("/street/find");
    expect(streetUrl.searchParams.get("oneway")).toBe("true");
    expect(streetUrl.searchParams.get("streettype")).toBe("residential");
  });

  test("rejects missing required parameters before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.geoloc({ lat: 1, lng: 2 });
    await expect(client.geocode({ address: "" })).rejects.toThrow("Missing required parameter: address");
    expect(calls).toHaveLength(1);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ numFound: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.streetSearch({ lat: 1, lng: 2 })).resolves.toEqual({ numFound: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.geoloc({ lat: 1, lng: 2 }).catch((err: unknown) => err);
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
    await expect(client.addressParsing({ address: "x" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text for non-JSON success payloads", async () => {
    const { fetch } = mockFetch(() => new Response("<results/>", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const text: unknown = await client.reverseGeocode({ lat: 1, lng: 2 });
    expect(text).toBe("<results/>");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.geoloc({ lat: 1, lng: 2 }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/geoloc/search")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /addressparser/parse",
      "GET /fulltext/search",
      "GET /geocoding/geocode",
      "GET /geoloc/search",
      "GET /reversegeocoding/reversegeocode",
      "GET /street/find",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("geocode handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ numFound: 1, result: [{ city: "Paris" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "geocode");
    if (!tool) {
      throw new Error("geocode tool missing");
    }
    const result = await tool.handler({ address: "Paris", country: "FR" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"numFound":1,"result":[{"city":"Paris"}]}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/geocoding/geocode");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("geoloc_search", { lat: 200, lng: 0 });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("fulltext_search", { q: "paris" });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("geoloc_search", { lat: 1, lng: 2 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("street_search and address_parse handlers reach their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const street = await server.callTool("street_search", { lat: 1, lng: 2, radius: 500 });
    expect(street.isError).toBeUndefined();
    const parsed = await server.callTool("address_parse", { address: "1 Main St" });
    expect(parsed.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/street/find");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/addressparser/parse");
  });

  test("reverse_geocode and fulltext_search handlers reach their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("reverse_geocode", { lat: 1, lng: 2 });
    await server.callTool("fulltext_search", { q: "paris", allwordsrequired: false });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/reversegeocoding/reversegeocode");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/fulltext/search");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
