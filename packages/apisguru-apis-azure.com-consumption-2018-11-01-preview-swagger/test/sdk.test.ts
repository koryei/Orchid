import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ChargesListByBillingProfile,
  type CreditSummary,
  type FetchLike,
  type OperationListResult,
  type PricesheetDownloadResponse,
} from "../src/client";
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

const ACCOUNT = "95b221a7-a3a2-5808-d690-659c180e8ccf";
const PROFILE = "f30c32de-fba9-4cf1-a146-2ff60881e0fe";
const SECTION = "f30c32de-fba9-4cf1-a146-2ff60881e0fe";
const INVOICE = "95869cd5-6f00-42b3-8708-04e85fef9e15";

const CHARGES: ChargesListByBillingProfile = {
  value: [
    {
      id: `/providers/Microsoft.Billing/billingAccounts/${ACCOUNT}/billingProfiles/${PROFILE}/providers/Microsoft.Consumption/charges/bcb1b554`,
      name: "bcb1b554",
      properties: {
        azureCharges: { currency: "USD", value: 27_000 },
        marketplaceCharges: { currency: "USD", value: 0 },
        usageEnd: "2019-02-28",
        usageStart: "2019-02-01",
      },
      type: "Microsoft.Consumption/charges",
    },
  ],
};

const CREDIT: CreditSummary = {
  id: `/providers/Microsoft.Billing/billingAccounts/${ACCOUNT}/billingProfiles/${PROFILE}/providers/Microsoft.Consumption/credits/balanceSummary/436626aa`,
  name: "436626aa",
  properties: {
    balanceSummary: {
      currentBalance: { currency: "USD", value: 100 },
      estimatedBalance: { currency: "USD", value: 600 },
    },
    expiredCredit: { currency: "USD", value: 0 },
    pendingCreditAdjustments: { currency: "USD", value: 500 },
    pendingEligibleCharges: { currency: "USD", value: 0 },
  },
  type: "Microsoft.Consumption/credits/balanceSummary",
};

const PRICESHEET: PricesheetDownloadResponse = {
  id: `/providers/Microsoft.Consumption/billingAccounts/${ACCOUNT}/pricesheets/default`,
  name: "default",
  properties: {
    downloadUrl: "https://myaccount.blob.core.windows.net/pricesheet?sv=2015-04-05",
    expiryTime: "03/05/2019 20:13:06",
  },
  type: "Microsoft.Consumption/pricesheets",
};

const OPERATIONS: OperationListResult = {
  nextLink: "https://management.azure.com/providers/Microsoft.Consumption/operations?$skiptoken=1",
  value: [
    {
      display: {
        operation: "Read",
        provider: "Microsoft.Consumption",
        resource: "UsageDetail",
      },
      name: "Microsoft.Consumption/usageDetails/read",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(9);
    expect(keys).toContain(
      `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/charges`
    );
    expect(keys).toContain(
      "POST /providers/Microsoft.Consumption/billingAccounts/{billingAccountId}/invoices/{invoiceName}/pricesheet/default/download"
    );
    expect(keys).toContain("GET /providers/Microsoft.Consumption/operations");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("chargesByBillingProfile sends api-version, dates and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CHARGES));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.chargesByBillingProfile({
      billingAccountId: ACCOUNT,
      billingProfileId: PROFILE,
      startDate: "2019-02-01",
      endDate: "2019-02-28",
    });
    expect(result).toEqual(CHARGES);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${ACCOUNT}/billingProfiles/${PROFILE}/providers/Microsoft.Consumption/charges`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01-preview");
    expect(url.searchParams.get("startDate")).toBe("2019-02-01");
    expect(url.searchParams.get("endDate")).toBe("2019-02-28");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("creditSummaryByBillingProfile hits the balanceSummary path", async () => {
    const { fetch, calls } = mockFetch(() => json(CREDIT));
    const client = createClient({ fetch });
    const result = await client.creditSummaryByBillingProfile({
      billingAccountId: ACCOUNT,
      billingProfileId: PROFILE,
    });
    expect(result.properties?.balanceSummary?.currentBalance?.value).toBe(100);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${ACCOUNT}/billingProfiles/${PROFILE}/providers/Microsoft.Consumption/credits/balanceSummary`
    );
  });

  test("chargesByInvoiceSection forwards $apply and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.chargesByInvoiceSection({
      billingAccountId: "account with space",
      invoiceSectionId: SECTION,
      startDate: "2019-02-01",
      endDate: "2019-02-28",
      apply: "properties/productName",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/account%20with%20space/invoiceSections/${SECTION}/providers/Microsoft.Consumption/charges`
    );
    expect(url.searchParams.get("$apply")).toBe("properties/productName");
  });

  test("chargesByBillingAccount omits unset optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.chargesByBillingAccount({ billingAccountId: ACCOUNT });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/providers/Microsoft.Billing/billingAccounts/${ACCOUNT}/providers/Microsoft.Consumption/charges`
    );
    expect(url.searchParams.has("$apply")).toBe(false);
    expect(url.searchParams.has("startDate")).toBe(false);
  });

  test("pricesheet downloads issue POST requests without a body", async () => {
    const { fetch, calls } = mockFetch(() => json(PRICESHEET, 202));
    const client = new OrchidClient({ fetch });
    const profileResult = await client.billingProfilePricesheetDownload({
      billingAccountId: ACCOUNT,
      billingProfileId: PROFILE,
    });
    const invoiceResult = await client.invoicePricesheetDownload({
      billingAccountId: ACCOUNT,
      invoiceName: INVOICE,
    });
    expect(profileResult.properties?.downloadUrl).toContain("pricesheet");
    expect(invoiceResult.properties?.expiryTime).toBe("03/05/2019 20:13:06");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Consumption/billingAccounts/${ACCOUNT}/invoices/${INVOICE}/pricesheet/default/download`
    );
  });

  test("operationsList returns the paged operation list", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.Consumption/usageDetails/read");
    expect(result.nextLink).toContain("$skiptoken=1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Consumption/operations");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(CHARGES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.chargesByBillingProfile({ billingAccountId: ACCOUNT, billingProfileId: PROFILE })
    ).resolves.toEqual(CHARGES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Consumption/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.chargesByBillingAccount({ billingAccountId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.operationsList({ apiVersion: "2018-11-01-preview" })
    ).resolves.toEqual(OPERATIONS);
    const injected = new OrchidClient({ fetch, maxRetries: 0, accessToken: "a\r\nX-Evil: 1" });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("times out a hanging request through AbortController", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, timeoutMs: 5 });
    await expect(client.operationsList()).rejects.toThrow("timed out");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(keys).toContain("GET /providers/Microsoft.Consumption/operations");
    expect(keys).toContain(
      "POST /providers/Microsoft.Consumption/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/pricesheet/default/download"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("charges_by_billing_profile handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CHARGES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "charges_by_billing_profile");
    if (!tool) {
      throw new Error("charges_by_billing_profile tool missing");
    }
    const result = await tool.handler({
      billingAccountId: ACCOUNT,
      billingProfileId: PROFILE,
      startDate: "2019-02-01",
      endDate: "2019-02-28",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CHARGES));
  });

  test("credit_summary_by_billing_profile validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("credit_summary_by_billing_profile", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("credit_summary_by_billing_profile", {
      billingAccountId: ACCOUNT,
      billingProfileId: PROFILE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("operations_list returns the payload and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("operations_list", {});
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual(OPERATIONS);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });

  test("invoice_pricesheet_download handler posts to the invoice path", async () => {
    const { fetch, calls } = mockFetch(() => json(PRICESHEET, 202));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "invoice_pricesheet_download");
    if (!tool) {
      throw new Error("invoice_pricesheet_download tool missing");
    }
    const result = await tool.handler({ billingAccountId: ACCOUNT, invoiceName: INVOICE });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Consumption/billingAccounts/${ACCOUNT}/invoices/${INVOICE}/pricesheet/default/download`
    );
  });
});
