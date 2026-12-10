import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { SDK_ENDPOINTS as RE_EXPORTED_ENDPOINTS, MCP_TOOLS as RE_EXPORTED_TOOLS } from "../src/index";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const COMPANY = "8a210b68-6988-11ed-a1eb-0242ac120002";
const CONNECTION = "2e9d2c44-f675-40ba-8049-353bfcb5e171";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(27);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("GET /data/companies/{companyId}/assess/excel");
    expect(keys).toContain("POST /data/companies/{companyId}/assess/excel/download");
    expect(keys).toContain("PATCH /data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("index re-exports the client and MCP catalogues", () => {
    expect(RE_EXPORTED_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(RE_EXPORTED_TOOLS).toBe(MCP_TOOLS);
  });
});

describe("OrchidClient", () => {
  test("listAvailableAccountCategories calls the categories endpoint", async () => {
    const payload = [
      { detailType: "Cash", subtype: "Current", type: "Asset", detailTypeDisplayName: "Cash" },
    ];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const categories = await client.listAvailableAccountCategories();
    expect(categories).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.codat.io/data/assess/accounts/categories");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEnhancedBalanceSheet fills path params and forwards query params", async () => {
    const payload = { reportInfo: { name: "enhanced_balance_sheet" }, reportData: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const report = await client.getEnhancedBalanceSheet(COMPANY, CONNECTION, {
      reportDate: "2023-01-31",
      periodLength: 2,
      numberOfPeriods: 3,
      includeDisplayNames: true,
    });
    expect(report).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/data/companies/${COMPANY}/connections/${CONNECTION}/assess/enhancedBalanceSheet`
    );
    expect(url.searchParams.get("reportDate")).toBe("2023-01-31");
    expect(url.searchParams.get("periodLength")).toBe("2");
    expect(url.searchParams.get("numberOfPeriods")).toBe("3");
    expect(url.searchParams.get("includeDisplayNames")).toBe("true");
  });

  test("getExcelReport decodes a binary octet-stream body", async () => {
    const bytes = new Uint8Array([80, 75, 3, 4]);
    const { fetch, calls } = mockFetch(
      () => new Response(bytes, { status: 200, headers: { "Content-Type": "application/octet-stream" } })
    );
    const client = new OrchidClient({ fetch });
    const report = await client.getExcelReport(COMPANY, { reportType: "audit" });
    expect(Array.from(report)).toEqual([80, 75, 3, 4]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/data/companies/${COMPANY}/assess/excel/download`);
    expect(url.searchParams.get("reportType")).toBe("audit");
  });

  test("updateAccountCategory sends a PATCH body and honours a custom baseUrl", async () => {
    const payload = { accountRef: { id: "acc-1", name: "Cash" }, confirmed: { type: "Asset" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/", headers: { "X-Test": "1" } });
    const result = await client.updateAccountCategory(COMPANY, CONNECTION, "acc-1", {
      confirmed: { detailType: "Cash", subtype: "Current", type: "Asset" },
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api/data/companies/${COMPANY}/connections/${CONNECTION}/assess/accounts/acc-1/categories`);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Test")).toBe("1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      confirmed: { detailType: "Cash", subtype: "Current", type: "Asset" },
    });
  });

  test("sends the API key as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ metadata: [] }));
    const client = new OrchidClient({ fetch, apiKey: "Basic abc123" });
    await client.getDataIntegrityStatus(COMPANY, "bankAccounts");
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic abc123");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = new OrchidClient({ fetch });
    await client.getDataIntegritySummaries(COMPANY, "bankAccounts", { query: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("rejects a missing path parameter before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    let caught: unknown = null;
    try {
      client.getAccountCategory(COMPANY, CONNECTION, "");
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof Error ? caught.message : "").toBe("Missing path parameter: accountId");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ summaries: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDataIntegritySummaries(COMPANY, "bankAccounts")).resolves.toEqual({
      summaries: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAvailableAccountCategories().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRecurringRevenueMetrics(COMPANY, CONNECTION)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEnhancedInvoicesReport(COMPANY, { page: 1 })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAvailableAccountCategories({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listAvailableAccountCategories()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(27);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("GET /data/assess/accounts/categories");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_available_account_categories handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ type: "Asset", subtype: "Current", detailType: "Cash" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_available_account_categories");
    if (!tool) {
      throw new Error("list_available_account_categories tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"Cash\"");
  });

  test("get_commerce_revenue_metrics validates input and forwards period params", async () => {
    const { fetch, calls } = mockFetch(() => json([{ reportInfo: { name: "revenue" } }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_commerce_revenue_metrics", {
      companyId: COMPANY,
      connectionId: CONNECTION,
      reportDate: "2023-01-31",
      periodLength: 1,
      numberOfPeriods: 2,
      periodUnit: "Fortnight",
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_commerce_revenue_metrics", {
      companyId: COMPANY,
      connectionId: CONNECTION,
      reportDate: "2023-01-31",
      periodLength: 1,
      numberOfPeriods: 2,
      periodUnit: "Month",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/data/companies/${COMPANY}/connections/${CONNECTION}/assess/commerceMetrics/revenue`
    );
    expect(url.searchParams.get("periodUnit")).toBe("Month");
    expect(url.searchParams.get("numberOfPeriods")).toBe("2");
  });

  test("update_accounts_categories forwards the confirmed categories body", async () => {
    const { fetch, calls } = mockFetch(() => json([{ accountRef: { id: "acc-1" } }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_accounts_categories", {
      companyId: COMPANY,
      connectionId: CONNECTION,
      categories: [{ accountRef: { id: "acc-1" }, confirmed: { type: "Asset" } }],
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      categories: [{ accountRef: { id: "acc-1" }, confirmed: { type: "Asset" } }],
    });
  });

  test("report handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_enhanced_balance_sheet", {
      companyId: COMPANY,
      connectionId: CONNECTION,
      reportDate: "2023-01-31",
      periodLength: 1,
      numberOfPeriods: 1,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
  });
});
