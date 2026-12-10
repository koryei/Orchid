import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const SITE = "https://www.example.com/";
const FEED = "https://www.example.com/sitemap.xml";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /sites",
      "DELETE /sites/{siteUrl}",
      "GET /sites/{siteUrl}",
      "PUT /sites/{siteUrl}",
      "POST /sites/{siteUrl}/searchAnalytics/query",
      "GET /sites/{siteUrl}/sitemaps",
      "DELETE /sites/{siteUrl}/sitemaps/{feedpath}",
      "GET /sites/{siteUrl}/sitemaps/{feedpath}",
      "PUT /sites/{siteUrl}/sitemaps/{feedpath}",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listSites returns the site entries and sends auth headers", async () => {
    const payload = { siteEntry: [{ siteUrl: SITE, permissionLevel: "siteOwner" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-123", apiKey: "key-abc" });
    const result = await client.listSites({ prettyPrint: false });
    expect(result.siteEntry?.[0]?.siteUrl).toBe(SITE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe("/webmasters/v3/sites");
    expect(calls[0]?.url.searchParams.get("key")).toBe("key-abc");
    expect(calls[0]?.url.searchParams.get("prettyPrint")).toBe("false");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getSite encodes the site URL as a single path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ siteUrl: SITE, permissionLevel: "siteFullUser" }));
    const client = createClient({ fetch });
    const site = await client.getSite(SITE);
    expect(site.permissionLevel).toBe("siteFullUser");
    expect(calls[0]?.url.pathname).toBe(`/webmasters/v3/sites/${encodeURIComponent(SITE)}`);
  });

  test("addSite and deleteSite use PUT and DELETE with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.addSite(SITE);
    await client.deleteSite(SITE);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[1]?.url.pathname).toBe(`/webmasters/v3/sites/${encodeURIComponent(SITE)}`);
  });

  test("querySearchAnalytics posts the JSON body to the query endpoint", async () => {
    const response = { responseAggregationType: "byPage", rows: [{ keys: ["/a"], clicks: 3 }] };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new OrchidClient({ fetch });
    const result = await client.querySearchAnalytics(SITE, {
      startDate: "2024-01-01",
      endDate: "2024-01-31",
      dimensions: ["page"],
      rowLimit: 10,
    });
    expect(result.rows?.[0]?.clicks).toBe(3);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(
      `/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      startDate: "2024-01-01",
      endDate: "2024-01-31",
      dimensions: ["page"],
      rowLimit: 10,
    });
  });

  test("listSitemaps forwards sitemapIndex and getSitemap resolves both path params", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ sitemap: [{ path: FEED, isPending: false }] })
    );
    const client = new OrchidClient({ fetch });
    const listed = await client.listSitemaps(SITE, { sitemapIndex: "https://www.example.com/index.xml" });
    expect(listed.sitemap?.[0]?.path).toBe(FEED);
    const index = calls[0]?.url.searchParams.get("sitemapIndex");
    expect(index).toBe("https://www.example.com/index.xml");
    expect(calls[0]?.url.pathname).toBe(`/webmasters/v3/sites/${encodeURIComponent(SITE)}/sitemaps`);

    await client.getSitemap(SITE, FEED);
    expect(calls[1]?.url.pathname).toBe(
      `/webmasters/v3/sites/${encodeURIComponent(SITE)}/sitemaps/${encodeURIComponent(FEED)}`
    );
  });

  test("submitSitemap and deleteSitemap hit the feedpath endpoint", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.submitSitemap(SITE, FEED);
    await client.deleteSitemap(SITE, FEED);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(calls[1]?.url.pathname.endsWith(`/sitemaps/${encodeURIComponent(FEED)}`)).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ siteEntry: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSites()).resolves.toEqual({ siteEntry: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSites().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSite(SITE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSites()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSites({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unresolved path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/sites")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://www.googleapis.com/webmasters/v3" });
    expect(() => safe.buildUrl("/sites/{siteUrl}", {})).toThrow("Unresolved path parameter");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.listSites()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(new Set(toolKeys).size).toBe(MCP_TOOLS.length);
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

  test("searchanalytics_query handler validates input and posts the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ rows: [{ keys: ["/a"], impressions: 9 }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("searchanalytics_query", { siteUrl: SITE, rowLimit: 0 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("searchanalytics_query", {
      siteUrl: SITE,
      startDate: "2024-01-01",
      endDate: "2024-01-31",
      dimensions: ["query"],
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      startDate: "2024-01-01",
      endDate: "2024-01-31",
      dimensions: ["query"],
    });
  });

  test("write tools report success payloads and HTTP failures as tool errors", async () => {
    let status = 200;
    const { fetch } = mockFetch(() => new Response("", { status }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const submitted = await server.callTool("sitemaps_submit", { siteUrl: SITE, feedpath: FEED });
    expect(submitted.isError).toBeUndefined();
    expect(submitted.content[0]?.text).toBe(
      JSON.stringify({ siteUrl: SITE, feedpath: FEED, submitted: true })
    );
    status = 403;
    const failure = await server.callTool("sites_delete", { siteUrl: SITE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
