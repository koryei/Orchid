import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CommerceClient,
  ENDPOINT_PATHS,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { CompanyPathInput, MCP_TOOLS, PagedCompanyPathInput, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const COMPANY_ID = "8a210b68-6988-11ed-a1eb-0242ac120002";
const CONNECTION_ID = "2e9d2c44-f675-40ba-8049-353bfcb5e171";

const PAGE = {
  _links: {
    self: { href: "/companies/1/data/commerce-orders" },
    current: { href: "/companies/1/data/commerce-orders?page=1" },
  },
  pageNumber: 1,
  pageSize: 100,
  totalResults: 1,
  results: [] as unknown[],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every path in the Commerce API spec", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    const paths = SDK_ENDPOINTS.map((endpoint) => endpoint.path);
    expect(new Set(paths).size).toBe(11);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("GET");
      expect(endpoint.path).toStartWith(
        "/companies/{companyId}/connections/{connectionId}/data/commerce-",
      );
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(paths).toContain(ENDPOINT_PATHS.customers);
    expect(paths).toContain(ENDPOINT_PATHS.transactions);
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS one to one with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("findTool resolves tools by name", () => {
    expect(findTool("list_orders")?.path).toBe(ENDPOINT_PATHS.orders);
    expect(findTool("get_company_info")?.path).toBe(ENDPOINT_PATHS.companyInfo);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("CommerceClient", () => {
  test("substitutes path parameters and sends paging query parameters", async () => {
    const mock = makeFetch([jsonResponse(PAGE)]);
    const client = createClient({ fetch: mock.fetch, headers: { Authorization: "Basic abc" } });
    const result = await client.listOrders({
      companyId: COMPANY_ID,
      connectionId: CONNECTION_ID,
      page: 2,
      pageSize: 50,
      query: "status=Paid",
      orderBy: "-modifiedDate",
    });

    expect(result.pageNumber).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.codat.io");
    expect(url.pathname).toBe(
      `/companies/${COMPANY_ID}/connections/${CONNECTION_ID}/data/commerce-orders`,
    );
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("query")).toBe("status=Paid");
    expect(url.searchParams.get("orderBy")).toBe("-modifiedDate");
  });

  test("percent-encodes path segments to block traversal", async () => {
    const mock = makeFetch([jsonResponse(PAGE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listPayments({ companyId: "../admin", connectionId: "a/b" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toContain("..%2Fadmin");
    expect(url.pathname).toContain("a%2Fb");
    expect(url.pathname).not.toContain("/admin");
  });

  test("parses the company info payload", async () => {
    const mock = makeFetch([
      jsonResponse({
        companyName: "Codat",
        companyLegalName: "Codat Limited",
        baseCurrency: "GBP",
        registrationNumber: "10480375",
        addresses: [{ city: "London", country: "United Kingdom", type: "Billing" }],
        phoneNumbers: [{ number: "(877) 492-8687", type: "Primary" }],
        webLinks: [{ type: "Website", url: "https://codat.io" }],
        accountBalances: [{ available: 10.5, currency: "GBP", pending: 1, reserved: 0 }],
        sourceUrls: { url1: "https://connect.sandbox.com/v2/customers" },
      }),
    ]);
    const client = new CommerceClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const info = await client.getCompanyInfo({ companyId: COMPANY_ID, connectionId: CONNECTION_ID });

    expect(info.companyLegalName).toBe("Codat Limited");
    expect(info.baseCurrency).toBe("GBP");
    expect(info.addresses?.[0]?.city).toBe("London");
    expect(info.phoneNumbers?.[0]?.type).toBe("Primary");
    expect(info.webLinks?.[0]?.url).toBe("https://codat.io");
    expect(info.accountBalances?.[0]?.available).toBe(10.5);
    expect(info.sourceUrls?.url1).toContain("connect.sandbox.com");
    expect(mock.calls[0]?.url).toBe(
      `https://example.test/companies/${COMPANY_ID}/connections/${CONNECTION_ID}/data/commerce-info`,
    );
  });

  test("parses tax components", async () => {
    const mock = makeFetch([
      jsonResponse({
        taxComponents: [
          { id: "85b32439", isCompound: false, name: "Sales Tax (10%)", rate: 0.1 },
          { id: "687e67ae", isCompound: true, name: "Sales Tax (15%)", rate: 0.15 },
        ],
      }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const taxes = await client.getTaxComponents({
      companyId: COMPANY_ID,
      connectionId: CONNECTION_ID,
    });

    expect(taxes.taxComponents?.length).toBe(2);
    expect(taxes.taxComponents?.[1]?.isCompound).toBe(true);
    expect(taxes.taxComponents?.[0]?.rate).toBe(0.1);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(PAGE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listCustomers({ companyId: COMPANY_ID, connectionId: CONNECTION_ID });

    expect(result.totalResults).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(PAGE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listTransactions({
      companyId: COMPANY_ID,
      connectionId: CONNECTION_ID,
    });

    expect(result.pageSize).toBe(100);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listLocations({ companyId: COMPANY_ID, connectionId: CONNECTION_ID }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listProducts({ companyId: COMPANY_ID, connectionId: CONNECTION_ID }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty path parameter before issuing a request", () => {
    const mock = makeFetch([jsonResponse(PAGE)]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.listDisputes({ companyId: "", connectionId: CONNECTION_ID })).toThrow(
      "Path parameter must not be empty",
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(PAGE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(
      client.listLocations({ companyId: COMPANY_ID, connectionId: CONNECTION_ID }),
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("paged tool handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ ...PAGE, results: [{ id: "15", customerName: "Daffy Duck" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools.find((entry) => entry.name === "list_customers");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({
      companyId: COMPANY_ID,
      connectionId: CONNECTION_ID,
      pageSize: 10,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as unknown as {
      results?: { customerName?: string }[];
    };
    expect(result.results?.[0]?.customerName).toBe("Daffy Duck");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("path-only tool handler hits the tax components endpoint", async () => {
    const mock = makeFetch([jsonResponse({ taxComponents: [{ id: "1", name: "VAT", rate: 0.2 }] })]);
    const tool = createTools({ fetch: mock.fetch }).find((entry) => entry.name === "get_tax_components");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({ companyId: COMPANY_ID, connectionId: CONNECTION_ID });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = (await tool.handler(parsed.data)) as unknown as {
      taxComponents?: { name?: string }[];
    };
    expect(result.taxComponents?.[0]?.name).toBe("VAT");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/data/commerce-taxComponents");
  });

  test("schemas reject empty identifiers and out-of-range paging", () => {
    expect(CompanyPathInput.safeParse({ companyId: "", connectionId: CONNECTION_ID }).success).toBe(false);
    expect(PagedCompanyPathInput.safeParse({ companyId: COMPANY_ID, connectionId: "" }).success).toBe(false);
    expect(
      PagedCompanyPathInput.safeParse({
        companyId: COMPANY_ID,
        connectionId: CONNECTION_ID,
        pageSize: 9000,
      }).success,
    ).toBe(false);
    expect(
      PagedCompanyPathInput.safeParse({
        companyId: COMPANY_ID,
        connectionId: CONNECTION_ID,
        page: 1,
      }).success,
    ).toBe(true);
  });
});
