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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /avm/rent/long-term",
      "GET /avm/value",
      "GET /listings/rental/long-term",
      "GET /listings/rental/long-term/{id}",
      "GET /listings/sale",
      "GET /listings/sale/{id}",
      "GET /markets",
      "GET /properties",
      "GET /properties/random",
      "GET /properties/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getRentEstimate forwards query parameters and the API key header", async () => {
    const payload = { rent: 1800, rentRangeLow: 1740, rentRangeHigh: 1860 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.getRentEstimate({
      address: "5500 Grand Lake Drive, San Antonio, TX, 78244",
      bedrooms: 4,
      compCount: 5,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/avm/rent/long-term");
    expect(url.searchParams.get("address")).toBe("5500 Grand Lake Drive, San Antonio, TX, 78244");
    expect(url.searchParams.get("bedrooms")).toBe("4");
    expect(url.searchParams.get("compCount")).toBe("5");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getValueEstimate omits undefined query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ price: 232000 }));
    const client = createClient({ fetch, baseUrl: "https://api.rentcast.io/v1/" });
    await client.getValueEstimate({ latitude: 29.475962, longitude: -98.351442, maxRadius: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/avm/value");
    expect(url.searchParams.get("latitude")).toBe("29.475962");
    expect(url.searchParams.get("longitude")).toBe("-98.351442");
    expect(url.searchParams.has("maxRadius")).toBe(false);
  });

  test("getRentalListings returns the decoded array and encodes pagination", async () => {
    const listings = [{ id: "1702-Cherry-Orchard-Dr,-Austin,-TX-78745", price: 2025 }];
    const { fetch, calls } = mockFetch(() => json(listings));
    const client = new OrchidClient({ fetch });
    const result = await client.getRentalListings({ city: "Austin", state: "TX", limit: 5, offset: 0 });
    expect(result).toEqual(listings);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/listings/rental/long-term");
    expect(url.searchParams.get("city")).toBe("Austin");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("offset")).toBe("0");
  });

  test("path parameter endpoints encode the id segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "abc/def" }));
    const client = new OrchidClient({ fetch });
    await client.getProperty("abc/def");
    await client.getSaleListing("a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/properties/abc%2Fdef");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/listings/sale/a%20b");
  });

  test("getMarketStatistics requires a zip code query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "29611", zipCode: "29611" }));
    const client = new OrchidClient({ fetch });
    const result = await client.getMarketStatistics({ zipCode: "29611", historyRange: 6 });
    expect(result).toEqual({ id: "29611", zipCode: "29611" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/markets");
    expect(url.searchParams.get("zipCode")).toBe("29611");
    expect(url.searchParams.get("historyRange")).toBe("6");
  });

  test("getRandomProperties passes the limit through", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "1" }]));
    const client = new OrchidClient({ fetch });
    await client.getRandomProperties(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/properties/random");
    expect(url.searchParams.get("limit")).toBe("3");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: "1" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProperties()).resolves.toEqual([{ id: "1" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSaleListings().catch((err: unknown) => err);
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
    await expect(client.getRentalListing("x")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getValueEstimate()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getProperties({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and empty path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/properties")).toThrow("Unsupported protocol");
    expect(() => client.getProperty("")).toThrow("Path parameter must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("property_records handler executes the SDK call", async () => {
    const records = [{ id: "5500-Grand-Lake-Dr,-San-Antonio,-TX-78244" }];
    const { fetch } = mockFetch(() => json(records));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "property_records");
    if (!tool) {
      throw new Error("property_records tool missing");
    }
    const result = await tool.handler({ city: "San Antonio", limit: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(records));
  });

  test("market_statistics handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("market_statistics", { zipCode: "12" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("market_statistics", { zipCode: "29611" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("rent estimate schema enforces compCount bounds", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "rent_estimate_long_term");
    if (!tool) {
      throw new Error("rent_estimate_long_term tool missing");
    }
    expect(tool.inputSchema.safeParse({ compCount: 4 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ compCount: 5 }).success).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
