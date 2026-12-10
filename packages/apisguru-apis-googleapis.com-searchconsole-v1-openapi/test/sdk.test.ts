import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SearchAnalyticsQueryResponse,
  type SitesListResponse,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SITE = "sc-domain:example.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1/urlInspection/index:inspect",
      "POST /v1/urlTestingTools/mobileFriendlyTest:run",
      "GET /webmasters/v3/sites",
      "DELETE /webmasters/v3/sites/{siteUrl}",
      "GET /webmasters/v3/sites/{siteUrl}",
      "PUT /webmasters/v3/sites/{siteUrl}",
      "POST /webmasters/v3/sites/{siteUrl}/searchAnalytics/query",
      "GET /webmasters/v3/sites/{siteUrl}/sitemaps",
      "DELETE /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
      "GET /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
      "PUT /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sitesList decodes the site entries", async () => {
    const payload: SitesListResponse = {
      siteEntry: [{ siteUrl: SITE, permissionLevel: "SITE_OWNER" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.sitesList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://searchconsole.googleapis.com/webmasters/v3/sites");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sitesGet percent-encodes the siteUrl path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ siteUrl: SITE, permissionLevel: "SITE_FULL_USER" }));
    const client = createClient({ fetch });
    const site = await client.sitesGet(SITE);
    expect(site.permissionLevel).toBe("SITE_FULL_USER");
    expect(calls[0]?.url).toBe(
      "https://searchconsole.googleapis.com/webmasters/v3/sites/sc-domain%3Aexample.com"
    );
  });

  test("sitesAdd and sitesDelete use PUT and DELETE on the site path", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.sitesAdd(SITE);
    await client.sitesDelete(SITE);
    expect(calls.map((c) => c.method)).toEqual(["PUT", "DELETE"]);
    expect(calls[0]?.url).toContain("/webmasters/v3/sites/sc-domain%3Aexample.com");
  });

  test("searchAnalyticsQuery posts the JSON body and forwards common params", async () => {
    const payload: SearchAnalyticsQueryResponse = {
      responseAggregationType: "BY_PAGE",
      rows: [{ clicks: 2, keys: ["/"] }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.searchAnalyticsQuery(
      SITE,
      { startDate: "2024-01-01", endDate: "2024-01-31", dimensions: ["QUERY"] },
      { key: "api-key", prettyPrint: false, xgafv: "2" }
    );
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/webmasters/v3/sites/sc-domain%3Aexample.com/searchAnalytics/query");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      startDate: "2024-01-01",
      endDate: "2024-01-31",
      dimensions: ["QUERY"],
    });
  });

  test("sitemapsList forwards sitemapIndex and sitemapsGet resolves feedpath", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/sitemaps")
        ? json({ sitemap: [{ path: "https://example.com/sitemap.xml" }] })
        : json({ path: "https://example.com/sitemap.xml", isSitemapsIndex: true })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.sitemapsList(SITE, { sitemapIndex: "https://example.com/index.xml" });
    expect(list.sitemap?.[0]?.path).toBe("https://example.com/sitemap.xml");
    const one = await client.sitemapsGet(SITE, "https://example.com/sitemap.xml");
    expect(one.isSitemapsIndex).toBe(true);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("sitemapIndex")).toBe(
      "https://example.com/index.xml"
    );
    expect(calls[1]?.url).toContain(encodeURIComponent("https://example.com/sitemap.xml"));
  });

  test("sitemapsSubmit and sitemapsDelete use PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.sitemapsSubmit(SITE, "https://example.com/sitemap.xml");
    await client.sitemapsDelete(SITE, "https://example.com/sitemap.xml");
    expect(calls.map((c) => c.method)).toEqual(["PUT", "DELETE"]);
  });

  test("urlInspectionInspect and mobileFriendlyTestRun post their payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/v1/urlInspection")
        ? json({ inspectionResult: { inspectionResultLink: "https://search.google.com/console" } })
        : json({ mobileFriendliness: "MOBILE_FRIENDLY", testStatus: { status: "COMPLETE" } })
    );
    const client = new OrchidClient({ fetch });
    const inspection = await client.urlInspectionInspect({
      inspectionUrl: "https://example.com/page",
      siteUrl: SITE,
    });
    expect(inspection.inspectionResult?.inspectionResultLink).toContain("search.google.com");
    const mobile = await client.mobileFriendlyTestRun({
      url: "https://example.com",
      requestScreenshot: true,
    });
    expect(mobile.testStatus?.status).toBe("COMPLETE");
    expect(calls[0]?.url).toContain("/v1/urlInspection/index:inspect");
    expect(calls[1]?.url).toContain("/v1/urlTestingTools/mobileFriendlyTest:run");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      url: "https://example.com",
      requestScreenshot: true,
    });
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ siteEntry: [] }));
    const client = new OrchidClient({ fetch });
    await client.sitesList({ key: undefined, callback: "", alt: "json" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["alt"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" })
        : json({ siteEntry: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.sitesList()).resolves.toEqual({ siteEntry: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.sitesList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403, message: "forbidden" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.sitesGet(SITE)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.sitesList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.sitesList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and unresolved path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/webmasters/v3/sites")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/webmasters/v3/sites/{siteUrl}")).toThrow(
      "Unresolved path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.sitesList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /v1/urlInspection/index:inspect",
      "POST /v1/urlTestingTools/mobileFriendlyTest:run",
      "GET /webmasters/v3/sites",
      "GET /webmasters/v3/sites/{siteUrl}",
      "DELETE /webmasters/v3/sites/{siteUrl}",
      "PUT /webmasters/v3/sites/{siteUrl}",
      "POST /webmasters/v3/sites/{siteUrl}/searchAnalytics/query",
      "GET /webmasters/v3/sites/{siteUrl}/sitemaps",
      "GET /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
      "DELETE /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
      "PUT /webmasters/v3/sites/{siteUrl}/sitemaps/{feedpath}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("sites_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ siteEntry: [{ siteUrl: SITE }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "sites_list");
    if (!tool) {
      throw new Error("sites_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ siteEntry: [{ siteUrl: SITE }] }));
  });

  test("search_analytics_query validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ rows: [{ clicks: 1 }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_analytics_query", {
      siteUrl: SITE,
      body: { rowLimit: 0 },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("search_analytics_query", {
      siteUrl: SITE,
      body: { startDate: "2024-01-01", endDate: "2024-01-02", rowLimit: 10 },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      startDate: "2024-01-01",
      endDate: "2024-01-02",
      rowLimit: 10,
    });
  });

  test("sitemaps_submit handler reports success and missing params fail validation", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sitemaps_submit", { siteUrl: SITE });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("sitemaps_submit", {
      siteUrl: SITE,
      feedpath: "https://example.com/sitemap.xml",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("url_inspection_inspect handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("url_inspection_inspect", {
      body: { inspectionUrl: "https://example.com", siteUrl: SITE },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
