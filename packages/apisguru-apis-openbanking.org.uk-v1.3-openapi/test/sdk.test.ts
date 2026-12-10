import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  OpenBankingClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import { ConditionalRequestInput, MCP_TOOLS, createMcpTools, findTool } from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const META = {
  LastUpdated: "2024-01-01T00:00:00Z",
  TotalResults: 1,
  Agreement: "Use of the APIs and any related data will be subject to the terms of the Open Licence",
  License: "https://www.openbanking.org.uk/open-licence",
  TermsOfUse: "https://www.openbanking.org.uk/terms",
};

const SAMPLE_ATM = {
  ATMID: "ATM-1",
  ATMServices: ["CashWithdrawal"],
  Address: { Country: "GB", PostCode: "EC2N 2DB", StreetName: "Bishopsgate" },
  Currency: ["GBP"],
  GeographicLocation: { Latitude: "51.514", Longitude: "-0.083" },
  Organisation: {
    Brand: { TrademarkID: "1", TrademarkIPOCode: "UK" },
    ParentOrganisation: { OrganisationName: { LegalName: "Test Bank" } },
  },
  SupportedLanguages: ["en"],
};

const SAMPLE_BRANCH = {
  ATMAtBranch: true,
  Address: { Country: "GB" },
  BranchIdentification: "BR-1",
  BranchType: "Physical",
  CustomerSegment: ["Personal"],
  OpeningTimes: [{ OpeningDay: "Monday", OpeningTime: "09:00:00.000", ClosingTime: "17:00:00.000" }],
  Organisation: {
    Brand: { TrademarkID: "1", TrademarkIPOCode: "UK" },
    ParentOrganisation: { OrganisationName: { LegalName: "Test Bank" } },
  },
  TelephoneNumber: "+44-20-1234",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/prs.openbanking.opendata.v1.3+json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ status: "500", title: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 12 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(12);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /atms");
    expect(keys).toContain("HEAD /atms");
    expect(keys).toContain("GET /branches");
    expect(keys).toContain("HEAD /branches");
    expect(keys).toContain("GET /business-current-accounts");
    expect(keys).toContain("HEAD /business-current-accounts");
    expect(keys).toContain("GET /commercial-credit-cards");
    expect(keys).toContain("HEAD /commercial-credit-cards");
    expect(keys).toContain("GET /personal-current-accounts");
    expect(keys).toContain("HEAD /personal-current-accounts");
    expect(keys).toContain("GET /unsecured-sme-loans");
    expect(keys).toContain("HEAD /unsecured-sme-loans");
  });

  test("MCP_TOOLS mirrors the SDK endpoint manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((t) => t.method === endpoint.method && t.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
  });

  test("findTool resolves known tools and returns undefined otherwise", () => {
    expect(findTool("get_atms")?.path).toBe("/atms");
    expect(findTool("head_unsecured_sme_loans")?.method).toBe("HEAD");
    expect(findTool("nope")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(12);
    expect(index.DEFAULT_BASE_URL).toBe(
      "https://developer.openbanking.org.uk/reference-implementation/open-banking/v1.3"
    );
    expect(typeof index.createClient).toBe("function");
    expect(typeof index.createMcpTools).toBe("function");
  });
});

describe("OpenBankingClient", () => {
  test("getAtms issues a GET with the Open Banking Accept header", async () => {
    const mock = makeFetch([jsonResponse({ meta: META, data: [SAMPLE_ATM] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAtms();

    expect(result.meta.TotalResults).toBe(1);
    expect(result.data[0]?.ATMID).toBe("ATM-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/atms`);
    expect(call?.headers.get("accept")).toBe("application/prs.openbanking.opendata.v1.3+json");
  });

  test("forwards If-Modified-Since and If-None-Match conditional headers", async () => {
    const mock = makeFetch([jsonResponse({ meta: META, data: [SAMPLE_BRANCH] })]);
    const client = new OpenBankingClient({ fetch: mock.fetch });
    await client.getBranches({
      ifModifiedSince: "Wed, 21 Oct 2015 07:28:00 GMT",
      ifNoneMatch: '"etag-1"',
    });

    const call = mock.calls[0];
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/branches`);
    expect(call?.headers.get("If-Modified-Since")).toBe("Wed, 21 Oct 2015 07:28:00 GMT");
    expect(call?.headers.get("If-None-Match")).toBe('"etag-1"');
  });

  test("head methods use the HEAD verb and tolerate an empty body", async () => {
    const mock = makeFetch([new Response(null, { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.headPersonalCurrentAccounts();

    expect(result).toEqual({});
    expect(mock.calls[0]?.method).toBe("HEAD");
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/personal-current-accounts`);
  });

  test("product collection methods parse their payloads", async () => {
    const mock = makeFetch([
      jsonResponse({ meta: META, data: [{ ProductIdentifier: "bca-1" }] }),
      jsonResponse({ meta: META, data: [{ ProductIdentifier: "ccc-1" }] }),
      jsonResponse({ meta: META, data: [{ ProductIdentifier: "sme-1" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const bca = await client.getBusinessCurrentAccounts();
    const ccc = await client.getCommercialCreditCards();
    const sme = await client.getUnsecuredSmeLoans();

    expect(bca.data[0]?.ProductIdentifier).toBe("bca-1");
    expect(ccc.data[0]?.ProductIdentifier).toBe("ccc-1");
    expect(sme.data[0]?.ProductIdentifier).toBe("sme-1");
    expect(mock.calls.map((c) => c.url)).toEqual([
      `${DEFAULT_BASE_URL}/business-current-accounts`,
      `${DEFAULT_BASE_URL}/commercial-credit-cards`,
      `${DEFAULT_BASE_URL}/unsecured-sme-loans`,
    ]);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ status: "429", title: "Too many requests" }, 429, { "Retry-After": "0" }),
      jsonResponse({ meta: META, data: [SAMPLE_ATM] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getAtms();

    expect(result.data[0]?.ATMID).toBe("ATM-1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ status: "503", title: "Service temporarily unavailable" }, 503),
      jsonResponse({ status: "502", title: "Bad gateway" }, 502),
      jsonResponse({ meta: META, data: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getAtms();

    expect(result.data).toEqual([]);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ status: "400", title: "Bad request", description: "could not be understood" }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.getAtms().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAtms()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a header value containing CRLF before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({ meta: META, data: [] })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAtms({ ifNoneMatch: "abc\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([jsonResponse({ meta: META, data: [] })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd", baseDelayMs: 1 });

    await expect(client.getAtms()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins a base path with a trailing slash correctly", async () => {
    const mock = makeFetch([jsonResponse({ meta: META, data: [] })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/open-banking/v1.3/" });

    await client.getAtms();
    expect(mock.calls[0]?.url).toBe("https://example.test/open-banking/v1.3/atms");
  });
});

describe("MCP tool handlers", () => {
  test("get_atms handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ meta: META, data: [SAMPLE_ATM] })]);
    const tools = createMcpTools({ fetch: mock.fetch });
    const tool = tools.find((t) => t.name === "get_atms");
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({ ifNoneMatch: '"abc"' });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.headers.get("If-None-Match")).toBe('"abc"');
    expect((result as { data: unknown[] }).data.length).toBe(1);
  });

  test("head_branches handler returns the head payload", async () => {
    const mock = makeFetch([new Response(null, { status: 200 })]);
    const tool = createMcpTools({ fetch: mock.fetch }).find((t) => t.name === "head_branches");
    if (!tool) throw new Error("head_branches tool missing");

    const result = await tool.handler({});
    expect(result).toEqual({});
    expect(mock.calls[0]?.method).toBe("HEAD");
  });

  test("ConditionalRequestInput accepts an empty object", () => {
    expect(ConditionalRequestInput.safeParse({}).success).toBe(true);
  });

  test("ConditionalRequestInput rejects unknown properties", () => {
    expect(ConditionalRequestInput.safeParse({ unexpected: true }).success).toBe(false);
  });

  test("ConditionalRequestInput rejects an empty string header value", () => {
    expect(ConditionalRequestInput.safeParse({ ifNoneMatch: "" }).success).toBe(false);
  });

  test("tool handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ status: "500", title: "Internal server error" }, 500)]);
    const tool = createMcpTools({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 0 }).find(
      (t) => t.name === "get_commercial_credit_cards"
    );
    if (!tool) throw new Error("get_commercial_credit_cards tool missing");

    await expect(tool.handler({})).rejects.toBeInstanceOf(ApiError);
  });
});
