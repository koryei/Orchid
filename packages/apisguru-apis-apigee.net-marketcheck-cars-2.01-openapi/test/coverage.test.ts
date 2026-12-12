import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("path templates with several placeholders", () => {
  test("getCachedImage fills listingID then imageID in order", async () => {
    const { fetch, calls } = mockFetch(() => json({ image: "abc" }));
    const client = createClient({ fetch });
    const cached = await client.getCachedImage("L-1", "IMG-9");
    expect(cached.image).toBe("abc");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/image/cache/car/L-1/IMG-9");
  });

  test("a missing path parameter is reported instead of sending an empty segment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(client.getCachedImage("L-1")).rejects.toThrow("Missing path parameter");
    expect(calls).toHaveLength(0);
  });

  test("numeric path parameters are stringified", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7 }));
    const client = createClient({ fetch });
    await client.getDealer(7);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/dealer/car/7");
  });

  test("every templated endpoint has at least one substitutable placeholder", () => {
    const templated = SDK_ENDPOINTS.filter((entry) => entry.path.includes("{"));
    expect(templated.length).toBeGreaterThan(20);
    for (const endpoint of templated) {
      const names = [...endpoint.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
      expect(names.length).toBeGreaterThan(0);
      expect(names.every((name) => typeof name === "string" && name.length > 0)).toBe(true);
    }
  });
});

describe("positional query parameters", () => {
  test("getClientFilters sends the country as a query value", async () => {
    const { fetch, calls } = mockFetch(() => json({ filters: "rule_type,field" }));
    const client = createClient({ fetch });
    await client.getClientFilters("CA");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/client/configure/get");
    expect(url.searchParams.get("country")).toBe("CA");
    expect(calls[0]?.method).toBe("GET");
  });

  test("crmCheck sends the sale date alongside the VIN", async () => {
    const { fetch, calls } = mockFetch(() => json({ for_sale: "yes" }));
    const client = createClient({ fetch });
    const result = await client.crmCheck("1FTFW1EF3EKE57182", "20240131");
    expect(result.for_sale).toBe("yes");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/crm_check/car/1FTFW1EF3EKE57182");
    expect(url.searchParams.get("sale_date")).toBe("20240131");
  });

  test("getTaxonomyTerms takes the field first and the rest as a query bag", async () => {
    const { fetch, calls } = mockFetch(() => json({ terms: ["ford"] }));
    const client = createClient({ fetch });
    await client.getTaxonomyTerms("make", { year: "2020", make: "ford" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("field")).toBe("make");
    expect(url.searchParams.get("year")).toBe("2020");
  });

  test("getPopularCars requires a car type and forwards optional filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ popular_cars: [] }));
    const client = createClient({ fetch });
    await client.getPopularCars("new", { state: "CA", country: "us" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("car_type")).toBe("new");
    expect(url.searchParams.get("state")).toBe("CA");
    expect(url.searchParams.get("country")).toBe("us");
  });
});

describe("optional parameter handling", () => {
  test("undefined, null and empty query values are dropped", async () => {
    const { fetch, calls } = mockFetch(() => json({ mds: 1 }));
    const client = createClient({ fetch });
    await client.getMDS({ vin: "1FTFW1EF3EKE57182", zip: undefined, state: "", city: null, radius: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("zip")).toBe(false);
    expect(url.searchParams.has("state")).toBe(false);
    expect(url.searchParams.has("city")).toBe(false);
    expect(url.searchParams.get("radius")).toBe("0");
  });

  test("an operation called with no arguments sends no query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ units_for_sale: 1 }));
    const client = createClient({ fetch });
    await client.getDailyStats();
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("a caller-supplied api_key wins over the client key", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.getDailyStats({ api_key: "explicit-key" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api_key")).toBe("explicit-key");
  });

  test("no api_key is sent when the client has none", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.getDailyStats();
    expect(new URL(calls[0]?.url ?? "").searchParams.has("api_key")).toBe(false);
  });
});

describe("error responses", () => {
  test("a 404 surfaces status and body on ApiError", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getListing(1).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
      expect(error.message).toContain("GET /listing/car/{id}");
    }
    expect(calls).toHaveLength(1);
  });

  test("501 and 505 upstream errors are not retried", async () => {
    for (const status of [501, 505]) {
      const { fetch, calls } = mockFetch(() => json({ message: "nope" }, status));
      const client = new OrchidClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
      await expect(client.getDailyStats()).rejects.toThrow(`HTTP ${status}`);
      expect(calls).toHaveLength(1);
    }
  });

  test("a 504 upstream error is retried", async () => {
    const { fetch, calls } = mockFetch((_url, call) => (call === 1 ? json({}, 504) : json({ ok: true })));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getDailyStats()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("maxRetries is clamped to the supported cap", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 503));
    const client = new OrchidClient({ fetch, maxRetries: 50, baseDelayMs: 0 });
    await expect(client.getDailyStats()).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(6);
  });
});

describe("request shapes", () => {
  test("custom headers are forwarded and Accept is always set", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "abc" } });
    await client.getDailyStats();
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("a GET never carries a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await client.searchActiveCars({ make: "ford" });
    expect(calls[0]?.body).toBeUndefined();
  });

  test("buildUrl is same-origin and skips empty values", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/v2/" });
    const url = client.buildUrl("/stats/car", { state: "CA", city: "" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v2/stats/car");
    expect(url.searchParams.get("state")).toBe("CA");
    expect(url.searchParams.has("city")).toBe(false);
  });

  test("an empty base path still resolves relative to the origin", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl("/search/car/active").toString()).toBe("https://example.test/search/car/active");
  });
});

describe("MCP tool schemas", () => {
  test("path ids accept a positive integer or a safe segment and reject hostile values", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_listing");
    if (!tool) throw new Error("get_listing tool missing");
    expect(tool.inputSchema.safeParse({ id: 12 }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ id: "abc-1" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ id: 0 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: "../etc/passwd" }).success).toBe(false);
  });

  test("VIN schemas enforce the alphanumeric length window", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "decode_car");
    if (!tool) throw new Error("decode_car tool missing");
    expect(tool.inputSchema.safeParse({ vin: "1FTFW1EF3EKE57182" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ vin: "short" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ vin: "1FTFW1EF3EKE5718!" }).success).toBe(false);
  });

  test("numeric bounds are enforced on radius and rows", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "search_active_cars");
    if (!tool) throw new Error("search_active_cars tool missing");
    expect(tool.inputSchema.safeParse({ radius: 8000 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ radius: 100 }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ rows: 5000 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ rows: 20 }).success).toBe(true);
  });

  test("enum fields reject unknown members", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "auto_complete");
    if (!tool) throw new Error("auto_complete tool missing");
    expect(tool.inputSchema.safeParse({ field: "make", input: "f", inventory_type: "bogus" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ field: "make", input: "f", inventory_type: "used" }).success).toBe(true);
  });

  test("ranking bodies require at least one listing id", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "rank_car");
    if (!tool) throw new Error("rank_car tool missing");
    expect(tool.inputSchema.safeParse({ listing_ids: [] }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ listing_ids: ["a"] }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ listing_ids: ["a"], ranking_criteria: { price: 2 } }).success).toBe(false);
  });

  test("every tool is wired to a distinct operation with a handler", () => {
    const ids = MCP_TOOLS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(MCP_TOOLS.length);
    expect(MCP_TOOLS.every((entry) => entry.description.length > 10)).toBe(true);
  });
});

describe("MCP handler dispatch", () => {
  test("a tool forwards path parameters and query parameters to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "1", photo_url: "u" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_listing_media", { id: "L1", append_api_key: true });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/listing/car/L1/media");
    expect(url.searchParams.get("append_api_key")).toBe("true");
  });

  test("a tool with a required positional value rejects an empty input", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_client_filters", {});
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("a POST tool sends the ranking body", async () => {
    const { fetch, calls } = mockFetch(() => json({ num_ranked: 1 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("rank_car", { listing_ids: ["a", "b"] });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ listing_ids: ["a", "b"] });
  });

  test("an unknown tool name is an error result and listTools matches the table", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi");
  });
});
