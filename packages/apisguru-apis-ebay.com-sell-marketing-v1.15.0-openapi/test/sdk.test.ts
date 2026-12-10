import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  ApiError,
  EbayMarketingClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client.js";
import { MCP_TOOLS, TOOL_DEFINITIONS, createTools, findTool, type McpTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/tab-separated-values" } });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ errors: [{ message: "unexpected call" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function mockedTool(mockFetch: typeof globalThis.fetch, name: string): McpTool {
  const tool = createTools({ fetch: mockFetch }).find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`tool not found: ${name}`);
  }
  return tool;
}

const SPEC_PATH = path.join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-ebay.com-sell-marketing-v1.15.0-openapi.json"
);

interface SpecDocument {
  paths: Record<string, Record<string, unknown>>;
}

function specEndpointKeys(): string[] {
  const doc = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as SpecDocument;
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (ops[method]) keys.push(`${method.toUpperCase()} ${p}`);
    }
  }
  return keys.sort();
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers exactly the operations defined by the OpenAPI spec", () => {
    const specKeys = specEndpointKeys();
    expect(specKeys.length).toBeGreaterThan(0);
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(sdkKeys).toEqual(specKeys);
    expect(new Set(sdkKeys).size).toBe(sdkKeys.length);
  });

  test("every SDK endpoint has a matching MCP tool with a Zod schema and a handler", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(typeof tool?.handler).toBe("function");
    }
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
  });

  test("MCP tool names are unique and discoverable", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(findTool("get_campaigns")?.path).toBe("/ad_campaign");
    expect(findTool("does_not_exist")).toBeUndefined();
    expect(TOOL_DEFINITIONS.length).toBe(MCP_TOOLS.length);
  });
});

describe("EbayMarketingClient", () => {
  test("getCampaigns sends query parameters and the marketplace header", async () => {
    const mock = makeFetch([
      jsonResponse({ total: 1, campaigns: [{ campaignId: "C-1", campaignStatus: "RUNNING" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.request<{ total: number }>("GET", "/ad_campaign", {
      query: { campaign_status: "RUNNING", limit: "10", offset: "0", ignored: undefined },
      marketplaceId: "EBAY_GB",
    });

    expect(result.total).toBe(1);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.ebay.com");
    expect(url.pathname).toBe("/sell/marketing/v1/ad_campaign");
    expect(url.searchParams.get("campaign_status")).toBe("RUNNING");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.has("ignored")).toBe(false);
    expect(call?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_GB");
  });

  test("createCampaign posts the JSON body with a content type header", async () => {
    const mock = makeFetch([emptyResponse(201)]);
    const client = new EbayMarketingClient({ fetch: mock.fetch });
    await client.request("POST", "/ad_campaign", {
      body: { campaignName: "Spring sale", fundingStrategy: { fundingModel: "COST_PER_SALE" } },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      campaignName: "Spring sale",
      fundingStrategy: { fundingModel: "COST_PER_SALE" },
    });
  });

  test("path parameters are encoded and template placeholders resolved", async () => {
    const mock = makeFetch([jsonResponse({ campaignId: "C 1" })]);
    const client = new EbayMarketingClient({ fetch: mock.fetch });
    const result = await client.request<{ campaignId: string }>(
      "GET",
      "/ad_campaign/{campaign_id}",
      { pathParams: { campaign_id: "C 1" } }
    );

    expect(result.campaignId).toBe("C 1");
    expect(mock.calls[0]?.url).toBe("https://api.ebay.com/sell/marketing/v1/ad_campaign/C%201");
  });

  test("path traversal and missing path parameters are rejected before any request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.request("GET", "/ad_campaign/{campaign_id}", {
        pathParams: { campaign_id: "../admin" },
      })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(client.request("GET", "/ad_campaign/{campaign_id}")).rejects.toThrow(
      "Missing required path parameter"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("CRLF injection in header values is rejected", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.request("GET", "/ad_campaign", { marketplaceId: "EBAY_US\r\nX-Evil: 1" })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("non-http protocols are rejected for the base URL", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.request("GET", "/ad_campaign")).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("a bearer token from getAccessToken is attached to the request", async () => {
    const mock = makeFetch([jsonResponse({ promotionSale: { currency: "USD" } })]);
    const client = createClient({ fetch: mock.fetch, getAccessToken: async () => "token-123" });
    await client.request("GET", "/promotion_summary_report", {
      query: { marketplace_id: "EBAY_US" },
    });

    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("a 429 response is retried with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ message: "rate limited" }] }, 429, { "Retry-After": "0" }),
      jsonResponse({ campaigns: [{ campaignId: "C-2" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.request<{ campaigns: { campaignId: string }[] }>(
      "GET",
      "/ad_campaign"
    );

    expect(result.campaigns[0]?.campaignId).toBe("C-2");
    expect(mock.calls.length).toBe(2);
  });

  test("a 503 response is retried and eventually rethrows when it keeps failing", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [] }, 503),
      jsonResponse({ errors: [] }, 503),
      jsonResponse({ errors: [] }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.request("GET", "/ad_campaign")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("a 400 response throws ApiError with the status and parsed body without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ message: "bad filter" }] }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    let caught: unknown;
    try {
      await client.request("GET", "/ad_campaign");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as { errors: { message: string }[] }).errors[0]?.message).toBe(
      "bad filter"
    );
    expect(mock.calls.length).toBe(1);
  });

  test("TSV report responses are returned as raw text", async () => {
    const mock = makeFetch([textResponse("campaign_id\tclicks\nC-1\t12\n")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.request<string>("GET", "/ad_report/{report_id}", {
      pathParams: { report_id: "R-1" },
      accept: "text/tab-separated-values",
    });

    expect(result).toContain("C-1");
    expect(mock.calls[0]?.headers.get("Accept")).toBe("text/tab-separated-values");
  });

  test("a timeout aborts the request and surfaces the abort error", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    await expect(client.request("GET", "/ad_campaign")).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("get_campaigns handler validates input and forwards query parameters", async () => {
    const mock = makeFetch([jsonResponse({ total: 2, campaigns: [{ campaignId: "C-1" }] })]);
    const tool = mockedTool(mock.fetch, "get_campaigns");
    const parsed = tool.inputSchema.safeParse({ limit: "5", campaign_status: "PAUSED" });
    expect(parsed.success).toBe(true);

    const result = (await tool.handler(parsed.success ? parsed.data : {})) as { total: number };
    expect(result.total).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("campaign_status")).toBe("PAUSED");
  });

  test("get_campaign handler resolves the campaign id into the path", async () => {
    const mock = makeFetch([jsonResponse({ campaignId: "C-9", campaignStatus: "ENDED" })]);
    const result = (await mockedTool(mock.fetch, "get_campaign").handler({
      campaign_id: "C-9",
    })) as { campaignStatus: string };

    expect(result.campaignStatus).toBe("ENDED");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/marketing/v1/ad_campaign/C-9");
  });

  test("create_ad_by_listing_id handler sends the request body", async () => {
    const mock = makeFetch([jsonResponse({ adId: "A-1" }, 201)]);
    await mockedTool(mock.fetch, "create_ad_by_listing_id").handler({
      campaign_id: "C-1",
      body: { listingId: "L-1", bidPercentage: "5.0" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/sell/marketing/v1/ad_campaign/C-1/ad");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ listingId: "L-1", bidPercentage: "5.0" });
  });

  test("get_keywords handler returns the keyword page", async () => {
    const mock = makeFetch([
      jsonResponse({ total: 1, keywords: [{ keywordId: "K-1", keywordStatus: "ACTIVE" }] }),
    ]);
    const result = (await mockedTool(mock.fetch, "get_keywords").handler({
      campaign_id: "C-1",
      ad_group_ids: "G-1",
      offset: "1",
    })) as { keywords: { keywordId: string }[] };

    expect(result.keywords[0]?.keywordId).toBe("K-1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/sell/marketing/v1/ad_campaign/C-1/keyword");
    expect(url.searchParams.get("ad_group_ids")).toBe("G-1");
    expect(url.searchParams.get("offset")).toBe("1");
  });

  test("get_promotions handler requires the marketplace id", async () => {
    const mock = makeFetch([jsonResponse({ total: 0, promotions: [] })]);
    const tool = mockedTool(mock.fetch, "get_promotions");
    expect(tool.inputSchema.safeParse({}).success).toBe(false);

    await tool.handler({ marketplace_id: "EBAY_US", promotion_status: "RUNNING" });
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/sell/marketing/v1/promotion");
    expect(url.searchParams.get("marketplace_id")).toBe("EBAY_US");
    expect(url.searchParams.get("promotion_status")).toBe("RUNNING");
  });

  test("get_report handler requests the tab-separated-values media type", async () => {
    const mock = makeFetch([textResponse("header\tvalue\n")]);
    const result = await mockedTool(mock.fetch, "get_report").handler({ report_id: "R-2" });

    expect(result).toBe("header\tvalue\n");
    expect(mock.calls[0]?.headers.get("Accept")).toBe("text/tab-separated-values");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/marketing/v1/ad_report/R-2");
  });

  test("pause_promotion and resume_promotion use POST without a body", async () => {
    const mock = makeFetch([emptyResponse(204), emptyResponse(204)]);
    await mockedTool(mock.fetch, "pause_promotion").handler({ promotion_id: "P-1@EBAY_US" });
    await mockedTool(mock.fetch, "resume_promotion").handler({ promotion_id: "P-1@EBAY_US" });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBeNull();
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/sell/marketing/v1/promotion/P-1%40EBAY_US/pause"
    );
    expect(mock.calls[1]?.method).toBe("POST");
  });

  test("strict schemas reject unknown properties and empty path parameters", () => {
    const tool = findTool("delete_campaign");
    expect(tool?.inputSchema.safeParse({ campaign_id: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ campaign_id: "C-1", unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ campaign_id: "C-1" }).success).toBe(true);
  });

  test("createTools builds an independent tool collection for a custom client", async () => {
    const mock = makeFetch([
      jsonResponse({ reportMetadata: [{ reportType: "ACCOUNT_PERFORMANCE_REPORT" }] }),
    ]);
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "get_report_metadata");
    const result = (await tool?.handler({})) as { reportMetadata: { reportType: string }[] };

    expect(result.reportMetadata[0]?.reportType).toBe("ACCOUNT_PERFORMANCE_REPORT");
    expect(tools.length).toBe(MCP_TOOLS.length);
  });

  test("handlers propagate ApiError from the SDK for failing responses", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ message: "not found" }] }, 404)]);

    await expect(
      mockedTool(mock.fetch, "get_campaign").handler({ campaign_id: "C-404" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("request bodies survive a JSON round-trip without losing nested data", async () => {
    const mock = makeFetch([jsonResponse({}, 202)]);
    const body: JsonObject = {
      reportType: "CAMPAIGN_PERFORMANCE_REPORT",
      dimensions: [{ dimensionKey: "campaign_id", annotationKeys: ["campaign_name"] }],
      metricKeys: ["clicks", "impressions"],
      dateFrom: "2024-01-01T00:00:00.000Z",
      dateTo: "2024-01-31T00:00:00.000Z",
    };
    await mockedTool(mock.fetch, "create_report_task").handler({ body });

    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(body);
    expect(mock.calls[0]?.method).toBe("POST");
  });
});
