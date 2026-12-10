import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TravelPartnerClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const PARENT = "accounts/123456789";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v3/{account}/hotels:setLiveOnGoogle",
      "DELETE /v3/{name}",
      "GET /v3/{name}",
      "PATCH /v3/{name}",
      "GET /v3/{name}/freeBookingLinksReportViews:query",
      "GET /v3/{name}/participationReportViews:query",
      "GET /v3/{name}/propertyPerformanceReportViews:query",
      "GET /v3/{parent}/accountLinks",
      "POST /v3/{parent}/accountLinks",
      "GET /v3/{parent}/brands",
      "POST /v3/{parent}/brands",
      "GET /v3/{parent}/hotelViews",
      "GET /v3/{parent}/hotelViews:summarize",
      "GET /v3/{parent}/icons",
      "POST /v3/{parent}/icons",
      "POST /v3/{parent}/listings:verify",
      "GET /v3/{parent}/priceAccuracyViews",
      "GET /v3/{parent}/priceAccuracyViews:summarize",
      "GET /v3/{parent}/priceCoverageViews",
      "GET /v3/{parent}/priceCoverageViews:latest",
      "GET /v3/{parent}/reconciliationReports",
      "POST /v3/{parent}/reconciliationReports",
      "POST /v3/{parent}/reconciliationReports:validate",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("travelpartner."))).toBe(true);
  });
});

describe("TravelPartnerClient", () => {
  test("listHotelViews hits the parent path with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ hotelViews: [] }));
    const client = new TravelPartnerClient({ fetch });
    const result = await client.listHotelViews(PARENT, { pageSize: 5, filter: "liveOnGoogle = 'TRUE'" });
    expect(result).toEqual({ hotelViews: [] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://travelpartner.googleapis.com");
    expect(url.pathname).toBe("/v3/accounts/123456789/hotelViews");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("liveOnGoogle = 'TRUE'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("setLiveOnGoogle posts a JSON body to the custom method", async () => {
    const { fetch, calls } = mockFetch(() => json({ updatedHotelIds: ["a"], failedHotelIds: [] }));
    const client = createClient({ fetch });
    const response = await client.setLiveOnGoogle(PARENT, { liveOnGoogle: true, partnerHotelIds: ["a"] });
    expect(response.updatedHotelIds).toEqual(["a"]);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/accounts/123456789/hotels:setLiveOnGoogle");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ liveOnGoogle: true, partnerHotelIds: ["a"] });
  });

  test("name-scoped operations reuse the /v3/{name} template with distinct methods", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/brands/my-brand") ? json({ name: "brand" }) : json({})
    );
    const client = new TravelPartnerClient({ fetch });
    await client.deleteAccountLink(`${PARENT}/accountLinks/1`);
    await client.getReconciliationReport(`${PARENT}/reconciliationReports/2024~r.csv`, {
      includePixels: true,
    });
    const patched = await client.patchBrand(`${PARENT}/brands/my-brand`, { displayNames: [] }, {
      updateMask: "brand.display_names",
    });
    expect(patched).toEqual({ name: "brand" });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `DELETE /v3/${PARENT}/accountLinks/1`,
      `GET /v3/${PARENT}/reconciliationReports/2024~r.csv`,
      `PATCH /v3/${PARENT}/brands/my-brand`,
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("includePixels")).toBe("true");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("updateMask")).toBe("brand.display_names");
  });

  test("report view queries pass aggregateBy, filter and pagination", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("participationReportViews")
        ? json({ results: [], nextPageToken: "n" })
        : json({ results: [] })
    );
    const client = new TravelPartnerClient({ fetch });
    await client.queryParticipationReport(PARENT, { aggregateBy: "date", filter: "date = '2024-01-01'" });
    await client.queryFreeBookingLinksReport(PARENT, { pageToken: "t" });
    await client.queryPropertyPerformanceReport(PARENT, { pageSize: 10 });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/v3/${PARENT}/participationReportViews:query`,
      `/v3/${PARENT}/freeBookingLinksReportViews:query`,
      `/v3/${PARENT}/propertyPerformanceReportViews:query`,
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("aggregateBy")).toBe("date");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("pageToken")).toBe("t");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("pageSize")).toBe("10");
  });

  test("mutating parent collections send bodies and required query fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new TravelPartnerClient({ fetch });
    await client.createAccountLink(PARENT, { googleAdsCustomerName: "customers/0123456789" });
    await client.createBrand(PARENT, "my-brand", { name: `${PARENT}/brands/my-brand` });
    await client.createIcon(PARENT, { imageData: "aGVsbG8=" });
    await client.verifyListings(PARENT, { xmlListing: "<listing/>" });
    await client.createReconciliationReport(PARENT, { contents: "c", fileName: "f.csv" });
    await client.validateReconciliationReport(PARENT, { contents: "c", fileName: "f.csv" });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST /v3/${PARENT}/accountLinks`,
      `POST /v3/${PARENT}/brands`,
      `POST /v3/${PARENT}/icons`,
      `POST /v3/${PARENT}/listings:verify`,
      `POST /v3/${PARENT}/reconciliationReports`,
      `POST /v3/${PARENT}/reconciliationReports:validate`,
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("brandId")).toBe("my-brand");
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ xmlListing: "<listing/>" });
  });

  test("read-only collection helpers reach every view endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TravelPartnerClient({ fetch });
    await client.listAccountLinks(PARENT);
    await client.listBrands(PARENT);
    await client.summarizeHotelViews(PARENT);
    await client.listIcons(PARENT);
    await client.listPriceAccuracyViews(PARENT);
    await client.summarizePriceAccuracy(PARENT);
    await client.listPriceCoverageViews(PARENT);
    await client.getLatestPriceCoverage(PARENT);
    await client.listReconciliationReports(PARENT, { startDate: "2024-01-01", endDate: "2024-02-01" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/v3/${PARENT}/accountLinks`,
      `/v3/${PARENT}/brands`,
      `/v3/${PARENT}/hotelViews:summarize`,
      `/v3/${PARENT}/icons`,
      `/v3/${PARENT}/priceAccuracyViews`,
      `/v3/${PARENT}/priceAccuracyViews:summarize`,
      `/v3/${PARENT}/priceCoverageViews`,
      `/v3/${PARENT}/priceCoverageViews:latest`,
      `/v3/${PARENT}/reconciliationReports`,
    ]);
    const last = new URL(calls[calls.length - 1]?.url ?? "");
    expect(last.searchParams.get("startDate")).toBe("2024-01-01");
    expect(last.searchParams.get("endDate")).toBe("2024-02-01");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new TravelPartnerClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.listBrands("accounts/../../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.listBrands("accounts/%2e%2e")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v3/{parent}/brands", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() =>
      new TravelPartnerClient({ baseUrl: "ftp://example.test" }).buildUrl("/v3/accounts/1/brands")
    ).toThrow("Unsupported protocol");
    const client = new TravelPartnerClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/v3/{parent}/brands", { parent: PARENT }).toString()).toBe(
      `https://example.test/api/v3/${PARENT}/brands`
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ brands: [] })
    );
    const client = new TravelPartnerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBrands(PARENT)).resolves.toEqual({ brands: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new TravelPartnerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listIcons(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new TravelPartnerClient({ fetch, maxRetries: 3 });
    await expect(client.listBrands(PARENT)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TravelPartnerClient({ fetch, maxRetries: 0 });
    await expect(client.listBrands(PARENT)).rejects.toThrow("Malformed JSON response");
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
    const client = new TravelPartnerClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" }, maxRetries: 0 });
    await expect(client.listBrands(PARENT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new TravelPartnerClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listBrands(PARENT)).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("hotel_views_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ hotelViews: [{ partnerHotelId: "h1" }] }));
    const tools = createMcpTools(new TravelPartnerClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hotel_views_list");
    if (!tool) {
      throw new Error("hotel_views_list tool missing");
    }
    const result = await tool.handler({ parent: PARENT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"hotelViews\":[{\"partnerHotelId\":\"h1\"}]}");
  });

  test("brands_patch validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "nope" }, 401));
    const server = createMcpServer(new TravelPartnerClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("brands_patch", { name: `${PARENT}/brands/b` });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("brands_patch", {
      name: "accounts/../secret",
      body: {},
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("brands_patch", {
      name: `${PARENT}/brands/b`,
      body: { displayNames: [] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new TravelPartnerClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-google.com-v3-openapi");
  });
});
