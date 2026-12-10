import { describe, expect, test } from "bun:test";
import { AdsenseClient, ApiError, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createAdUnitsCreateTool, createReportsGenerateTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const SPEC_ENDPOINTS: ReadonlyArray<{ method: string; path: string }> = [
  { method: "GET", path: "/v2/accounts" },
  { method: "GET", path: "/v2/{account}/reports:generate" },
  { method: "GET", path: "/v2/{account}/reports:generateCsv" },
  { method: "DELETE", path: "/v2/{name}" },
  { method: "GET", path: "/v2/{name}" },
  { method: "PATCH", path: "/v2/{name}" },
  { method: "GET", path: "/v2/{name}/adBlockingRecoveryTag" },
  { method: "GET", path: "/v2/{name}/adcode" },
  { method: "GET", path: "/v2/{name}/saved" },
  { method: "GET", path: "/v2/{name}/saved:generate" },
  { method: "GET", path: "/v2/{name}/saved:generateCsv" },
  { method: "GET", path: "/v2/{parent}/adclients" },
  { method: "GET", path: "/v2/{parent}/adunits" },
  { method: "POST", path: "/v2/{parent}/adunits" },
  { method: "GET", path: "/v2/{parent}/alerts" },
  { method: "GET", path: "/v2/{parent}/customchannels" },
  { method: "POST", path: "/v2/{parent}/customchannels" },
  { method: "GET", path: "/v2/{parent}/payments" },
  { method: "GET", path: "/v2/{parent}/reports/saved" },
  { method: "GET", path: "/v2/{parent}/sites" },
  { method: "GET", path: "/v2/{parent}/urlchannels" },
  { method: "GET", path: "/v2/{parent}:listChildAccounts" },
  { method: "GET", path: "/v2/{parent}:listLinkedAdUnits" },
  { method: "GET", path: "/v2/{parent}:listLinkedCustomChannels" },
];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI path and method exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(SPEC_ENDPOINTS.length);
    for (const endpoint of SPEC_ENDPOINTS) {
      const matches = SDK_ENDPOINTS.filter(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path,
      );
      expect(matches.length).toBe(1);
      expect(typeof matches[0]?.operationId).toBe("string");
    }
  });

  test("MCP_TOOLS covers every OpenAPI path and method with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SPEC_ENDPOINTS.length);
    for (const endpoint of SPEC_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });
});

describe("AdsenseClient", () => {
  test("lists accounts with pagination query parameters", async () => {
    const mock = makeFetch([jsonResponse({ accounts: [{ name: "accounts/pub-1" }], nextPageToken: "t2" })]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-abc" });
    const result = await client.accountsList({ pageSize: 50, pageToken: "t1" });

    expect(result.nextPageToken).toBe("t2");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://adsense.googleapis.com");
    expect(url.pathname).toBe("/v2/accounts");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("pageToken")).toBe("t1");
  });

  test("expands path parameters and repeats array query values", async () => {
    const mock = makeFetch([jsonResponse({ headers: [], rows: [] })]);
    const client = new AdsenseClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.accountsReportsGenerate("accounts/pub-1", {
      dimensions: ["DATE", "COUNTRY_NAME"],
      metrics: ["PAGE_VIEWS", "CLICKS"],
      dateRange: "LAST_7_DAYS",
      limit: 100,
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v2/accounts/pub-1/reports:generate");
    expect(url.searchParams.getAll("dimensions")).toEqual(["DATE", "COUNTRY_NAME"]);
    expect(url.searchParams.getAll("metrics")).toEqual(["PAGE_VIEWS", "CLICKS"]);
    expect(url.searchParams.get("dateRange")).toBe("LAST_7_DAYS");
    expect(url.searchParams.get("limit")).toBe("100");
  });

  test("sends a JSON body on PATCH and none on GET", async () => {
    const mock = makeFetch([jsonResponse({ name: "accounts/1/adclients/2/customchannels/3" }), jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await client.customChannelsPatch(
      "accounts/1/adclients/2/customchannels/3",
      { displayName: "News" },
      { updateMask: "displayName" },
    );
    await client.sitesGet("accounts/1/sites/example.com");

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ displayName: "News" }));
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("displayName");
    expect(mock.calls[1]?.method).toBe("GET");
    expect(mock.calls[1]?.body).toBeUndefined();
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/v2/accounts/1/sites/example.com");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ adClients: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.adClientsList("accounts/pub-1");

    expect(result.adClients).toEqual([]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ sites: [{ name: "accounts/1/sites/a.com" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.sitesList("accounts/1");

    expect(Array.isArray(result.sites)).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 404 } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.paymentsList("accounts/1")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.adClientsList("accounts/1")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing path parameter before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.sitesGet("")).rejects.toThrow("Missing path parameter: name");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http base urls", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.accountsList()).rejects.toThrow("Unsupported protocol: file:");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("reports generate tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ headers: [{ name: "DATE" }], rows: [] })]);
    const tool = createReportsGenerateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      account: "accounts/pub-1",
      metrics: ["PAGE_VIEWS"],
      dimensions: ["DATE"],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(Array.isArray(result.headers)).toBe(true);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/accounts/pub-1/reports:generate");
    expect(url.searchParams.getAll("metrics")).toEqual(["PAGE_VIEWS"]);
  });

  test("ad unit create tool posts a JSON body to the parent path", async () => {
    const mock = makeFetch([jsonResponse({ name: "accounts/1/adclients/2/adunits/3" })]);
    const tool = createAdUnitsCreateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      parent: "accounts/1/adclients/2",
      body: { displayName: "Sidebar", contentAdsSettings: { size: "728x90", type: "DISPLAY" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.name).toBe("accounts/1/adclients/2/adunits/3");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v2/accounts/1/adclients/2/adunits");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      displayName: "Sidebar",
      contentAdsSettings: { size: "728x90", type: "DISPLAY" },
    });
  });

  test("schemas reject empty path parameters and unknown properties", () => {
    const tool = findTool("adsense_sites_get");
    expect(tool).toBeDefined();
    if (!tool) return;
    expect(tool.inputSchema.safeParse({ name: "" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ name: "accounts/1/sites/a.com", unexpected: true }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ name: "accounts/1/sites/a.com" }).success).toBe(true);
  });

  test("handler rejects input that does not satisfy the schema", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tool = createReportsGenerateTool({ fetch: mock.fetch });

    await expect(tool.handler({ account: "" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});
