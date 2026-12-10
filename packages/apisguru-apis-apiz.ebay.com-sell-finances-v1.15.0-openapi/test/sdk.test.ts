import { describe, expect, test } from "bun:test";
import { ApiError, EbayFinancesClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  GetPayoutInput,
  GetPayoutsInput,
  MCP_TOOLS,
  createGetPayoutTool,
  createGetPayoutsTool,
  createGetSellerFundsSummaryTool,
  createGetTransactionsTool,
  createGetTransferTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const PAYOUTS_SAMPLE = {
  href: "https://apiz.ebay.com/sell/finances/v1/payout",
  limit: 20,
  offset: 0,
  total: 1,
  payouts: [
    {
      payoutId: "PAYOUT-1",
      payoutStatus: "SUCCEEDED",
      payoutDate: "2023-05-01T10:00:00.000Z",
      amount: { value: "100.00", currency: "USD" },
      transactionCount: 3,
    },
  ],
};

const PAYOUT_SAMPLE = {
  payoutId: "PAYOUT-1",
  payoutStatus: "SUCCEEDED",
  amount: { value: "100.00", currency: "USD" },
  payoutInstrument: { instrumentType: "BANK", nickname: "checking", accountLastFourDigits: "1234" },
  transactionCount: 3,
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ errors: [{ message: "unexpected call" }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover all 7 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(sdkKeys).toEqual([
      "GET /payout",
      "GET /payout/{payout_Id}",
      "GET /payout_summary",
      "GET /seller_funds_summary",
      "GET /transaction",
      "GET /transaction_summary",
      "GET /transfer/{transfer_Id}",
    ]);
    for (const key of sdkKeys) {
      const [method, path] = key.split(" ");
      const tool = MCP_TOOLS.find((entry) => entry.method === method && entry.path === path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("get_payouts")?.path).toBe("/payout");
    expect(findTool("get_transfer")?.operationId).toBe("getTransfer");
  });
});

describe("EbayFinancesClient", () => {
  test("getPayouts sends filter, limit, offset, sort and the marketplace header", async () => {
    const mock = makeFetch([jsonResponse(PAYOUTS_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getPayouts({
      filter: "payoutStatus:{SUCCEEDED}",
      limit: "10",
      offset: "0",
      sort: "payoutDate",
      marketplaceId: "EBAY_GB",
    });

    expect(result.payouts?.[0]?.payoutId).toBe("PAYOUT-1");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://apiz.ebay.com");
    expect(url.pathname).toBe("/sell/finances/v1/payout");
    expect(url.searchParams.get("filter")).toBe("payoutStatus:{SUCCEEDED}");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("sort")).toBe("payoutDate");
    expect(call?.headers.get("X-EBAY-C-MARKETPLACE-ID")).toBe("EBAY_GB");
  });

  test("getPayout encodes the path parameter and resolves the template", async () => {
    const mock = makeFetch([jsonResponse(PAYOUT_SAMPLE)]);
    const client = new EbayFinancesClient({ fetch: mock.fetch, baseUrl: "https://example.test/sell/finances/v1" });
    const result = await client.getPayout({ payoutId: "PAYOUT 1" });

    expect(result.payoutId).toBe("PAYOUT-1");
    expect(mock.calls[0]?.url).toBe("https://example.test/sell/finances/v1/payout/PAYOUT%201");
  });

  test("getTransfer rejects path traversal in the transfer id before any request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getTransfer({ transferId: "../admin" })).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("getSellerFundsSummary parses the funds payload and adds the bearer token", async () => {
    const mock = makeFetch([
      jsonResponse({
        availableFunds: { value: "10.00", currency: "USD" },
        processingFunds: { value: "5.00", currency: "USD" },
        fundsOnHold: { value: "1.00", currency: "USD" },
        totalFunds: { value: "16.00", currency: "USD" },
      }),
    ]);
    const client = createClient({
      fetch: mock.fetch,
      getAccessToken: async () => "token-123",
    });
    const result = await client.getSellerFundsSummary();

    expect(result.totalFunds?.value).toBe("16.00");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/sell/finances/v1/seller_funds_summary");
    expect(url.search).toBe("");
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getTransactions retries a 429 with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ message: "rate limited" }] }, 429, { "Retry-After": "0" }),
      jsonResponse({ total: 1, transactions: [{ transactionId: "T-1", transactionType: "SALE" }] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getTransactions({ filter: "transactionType:{SALE}" });

    expect(result.transactions?.[0]?.transactionId).toBe("T-1");
    expect(mock.calls.length).toBe(2);
    expect(new URL(mock.calls[1]?.url ?? "").searchParams.get("filter")).toBe("transactionType:{SALE}");
  });

  test("getTransactionSummary throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ message: "bad filter" }] }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getTransactionSummary({ filter: "bogus" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("getPayoutSummary throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getPayoutSummary()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tool handlers", () => {
  test("get_payouts handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(PAYOUTS_SAMPLE)]);
    const tool = createGetPayoutsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ limit: "5", filter: "payoutStatus:{SUCCEEDED}" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.total).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("get_payout handler forwards the payout id into the path", async () => {
    const mock = makeFetch([jsonResponse(PAYOUT_SAMPLE)]);
    const tool = createGetPayoutTool({ fetch: mock.fetch });
    const result = await tool.handler({ payoutId: "PAYOUT-1" });

    expect(result.payoutStatus).toBe("SUCCEEDED");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/finances/v1/payout/PAYOUT-1");
  });

  test("get_seller_funds_summary handler returns the parsed response", async () => {
    const mock = makeFetch([jsonResponse({ availableFunds: { value: "1.00", currency: "USD" } })]);
    const tool = createGetSellerFundsSummaryTool({ fetch: mock.fetch });
    const result = await tool.handler({});

    expect(result.availableFunds?.currency).toBe("USD");
    expect(mock.calls.length).toBe(1);
  });

  test("get_transactions handler returns the transaction list", async () => {
    const mock = makeFetch([jsonResponse({ total: 2, transactions: [{ transactionId: "T-1" }, { transactionId: "T-2" }] })]);
    const tool = createGetTransactionsTool({ fetch: mock.fetch });
    const result = await tool.handler({ offset: "1" });

    expect(result.transactions?.length).toBe(2);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("offset")).toBe("1");
  });

  test("get_transfer handler resolves the transfer path", async () => {
    const mock = makeFetch([jsonResponse({ transferId: "TR-9", transferAmount: { value: "2.00", currency: "USD" } })]);
    const tool = createGetTransferTool({ fetch: mock.fetch });
    const result = await tool.handler({ transferId: "TR-9" });

    expect(result.transferId).toBe("TR-9");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/sell/finances/v1/transfer/TR-9");
  });

  test("schemas reject empty required identifiers and unknown properties", () => {
    expect(GetPayoutInput.safeParse({ payoutId: "" }).success).toBe(false);
    expect(GetPayoutInput.safeParse({ payoutId: "P-1", unexpected: true }).success).toBe(false);
    expect(GetPayoutsInput.safeParse({ limit: "10" }).success).toBe(true);
  });
});
