import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  FundServiceClient,
  FundServiceError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  accountHolderBalanceInput,
  createMcpTools,
  debitAccountHolderInput,
  findTool,
  transferFundsInput,
} from "../src/mcp";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (captured: Captured, call: number) => Response,
  captured: Captured[] = []
): typeof globalThis.fetch {
  let call = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const record: Captured = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    captured.push(record);
    call += 1;
    return responder(record, call);
  };
  return impl as typeof globalThis.fetch;
}

const jsonResponse = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const SPEC_ENDPOINTS = [
  { method: "POST", path: "/accountHolderBalance", operationId: "post-accountHolderBalance" },
  { method: "POST", path: "/accountHolderTransactionList", operationId: "post-accountHolderTransactionList" },
  { method: "POST", path: "/debitAccountHolder", operationId: "post-debitAccountHolder" },
  { method: "POST", path: "/payoutAccountHolder", operationId: "post-payoutAccountHolder" },
  { method: "POST", path: "/refundFundsTransfer", operationId: "post-refundFundsTransfer" },
  { method: "POST", path: "/refundNotPaidOutTransfers", operationId: "post-refundNotPaidOutTransfers" },
  { method: "POST", path: "/setupBeneficiary", operationId: "post-setupBeneficiary" },
  { method: "POST", path: "/transferFunds", operationId: "post-transferFunds" },
];

function lastCall(captured: Captured[]): Captured {
  const call = captured[captured.length - 1];
  if (!call) throw new Error("expected a captured request");
  return call;
}

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => ({ method: e.method, path: e.path, operationId: e.operationId }))).toEqual(
      SPEC_ENDPOINTS
    );
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.map((t) => ({ method: t.method, path: t.path }))).toEqual(
      SPEC_ENDPOINTS.map((e) => ({ method: e.method, path: e.path }))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });
});

describe("FundServiceClient", () => {
  test("accountHolderBalance posts JSON to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(
        () => jsonResponse({ pspReference: "p1", resultCode: "Success", totalBalance: { balance: [] } }),
        captured
      ),
    });
    const result = await client.accountHolderBalance({ accountHolderCode: "AH123" });
    expect(result.pspReference).toBe("p1");
    expect(result.resultCode).toBe("Success");
    const call = lastCall(captured);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/accountHolderBalance`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ accountHolderCode: "AH123" });
  });

  test("accountHolderTransactionList honours a custom base URL and basic auth", async () => {
    const captured: Captured[] = [];
    const client = new FundServiceClient({
      baseUrl: "https://example.test/cal/services/Fund/v3/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ resultCode: "Success", submittedAsync: false }), captured),
    });
    const result = await client.accountHolderTransactionList({
      accountHolderCode: "AH123",
      transactionListsPerAccount: [{ TransactionListForAccount: { accountCode: "AC1", page: 1 } }],
    });
    expect(result.submittedAsync).toBe(false);
    const call = lastCall(captured);
    expect(call.url).toBe("https://example.test/cal/services/Fund/v3/accountHolderTransactionList");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      accountHolderCode: "AH123",
      transactionListsPerAccount: [{ TransactionListForAccount: { accountCode: "AC1", page: 1 } }],
    });
  });

  test("debitAccountHolder forwards nested split instructions", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ pspReference: "p2", merchantReferences: ["r1"] }), captured),
    });
    const result = await client.debitAccountHolder({
      accountHolderCode: "AH123",
      amount: { currency: "USD", value: 6200 },
      bankAccountUUID: "000b81aa-ae7e-4492-aa7e-72b2129dce0c",
      merchantAccount: "MerchantAccount",
      splits: [{ account: "8535516988037431", amount: { value: 6000 }, reference: "r1", type: "MarketPlace" }],
    });
    expect(result.merchantReferences).toEqual(["r1"]);
    expect(JSON.parse(lastCall(captured).body ?? "{}")).toEqual({
      accountHolderCode: "AH123",
      amount: { currency: "USD", value: 6200 },
      bankAccountUUID: "000b81aa-ae7e-4492-aa7e-72b2129dce0c",
      merchantAccount: "MerchantAccount",
      splits: [{ account: "8535516988037431", amount: { value: 6000 }, reference: "r1", type: "MarketPlace" }],
    });
  });

  test("payout, refund, beneficiary and transfer helpers hit their own paths", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured),
    });
    await client.payoutAccountHolder({ accountCode: "AC1", accountHolderCode: "AH123" });
    await client.refundFundsTransfer({ amount: { currency: "EUR", value: 1000 }, originalReference: "PSP1" });
    await client.refundNotPaidOutTransfers({ accountCode: "AC1", accountHolderCode: "AH123" });
    await client.setupBeneficiary({ destinationAccountCode: "D1", sourceAccountCode: "S1" });
    await client.transferFunds({
      amount: { currency: "EUR", value: 2000 },
      destinationAccountCode: "D1",
      sourceAccountCode: "S1",
      transferCode: "TransferCode_1",
    });
    expect(captured.map((c) => new URL(c.url).pathname.split("/").pop())).toEqual([
      "payoutAccountHolder",
      "refundFundsTransfer",
      "refundNotPaidOutTransfers",
      "setupBeneficiary",
      "transferFunds",
    ]);
  });

  test("throws FundServiceError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "702", status: 400 }, 400)),
    });
    const error = await client.accountHolderBalance({ accountHolderCode: "AH123" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FundServiceError);
    const err = error as FundServiceError;
    expect(err.status).toBe(400);
    expect((err.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) =>
          call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ resultCode: "Success" }),
        captured
      ),
    });
    const result = await client.transferFunds({
      amount: { currency: "EUR", value: 1 },
      destinationAccountCode: "D1",
      sourceAccountCode: "S1",
      transferCode: "T1",
    });
    expect(result.resultCode).toBe("Success");
    expect(captured.length).toBe(3);
  });

  test("gives up after exhausting retries on 502", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 1,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ message: "bad gateway" }, 502), captured),
    });
    const error = await client.setupBeneficiary({ destinationAccountCode: "D1", sourceAccountCode: "S1" }).catch(
      (e: unknown) => e
    );
    expect(error).toBeInstanceOf(FundServiceError);
    expect((error as FundServiceError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.accountHolderBalance({ accountHolderCode: "AH123" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })),
    });
    const error = await client
      .refundNotPaidOutTransfers({ accountCode: "AC1", accountHolderCode: "AH123" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FundServiceError);
    expect((error as FundServiceError).status).toBe(200);
  });

  test("blocks CRLF header injection and non-http base URLs", async () => {
    const injected = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const crlfError = await injected.accountHolderBalance({ accountHolderCode: "AH123" }).catch((e: unknown) => e);
    expect(crlfError).toBeInstanceOf(FundServiceError);
    expect((crlfError as Error).message).toContain("CRLF");

    const fileClient = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const urlError = await fileClient.accountHolderBalance({ accountHolderCode: "AH123" }).catch((e: unknown) => e);
    expect(urlError).toBeInstanceOf(FundServiceError);
    expect((urlError as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("every tool handler calls its endpoint through the SDK", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured) });
    const inputs: Record<string, unknown> = {
      accountHolderBalance: { accountHolderCode: "AH123" },
      accountHolderTransactionList: { accountHolderCode: "AH123" },
      debitAccountHolder: {
        accountHolderCode: "AH123",
        amount: { currency: "USD", value: 6200 },
        bankAccountUUID: "bank-uuid",
        merchantAccount: "MerchantAccount",
        splits: [{ amount: { value: 6000 }, type: "MarketPlace" }],
      },
      payoutAccountHolder: { accountCode: "AC1", accountHolderCode: "AH123" },
      refundFundsTransfer: { amount: { currency: "EUR", value: 1000 }, originalReference: "PSP1" },
      refundNotPaidOutTransfers: { accountCode: "AC1", accountHolderCode: "AH123" },
      setupBeneficiary: { destinationAccountCode: "D1", sourceAccountCode: "S1" },
      transferFunds: {
        amount: { currency: "EUR", value: 2000 },
        destinationAccountCode: "D1",
        sourceAccountCode: "S1",
        transferCode: "TransferCode_1",
      },
    };
    for (const tool of tools) {
      const result = (await tool.handler(inputs[tool.name])) as { resultCode?: string };
      expect(result.resultCode).toBe("Success");
      expect(new URL(lastCall(captured).url).pathname.endsWith(tool.path)).toBe(true);
    }
    expect(captured.length).toBe(SPEC_ENDPOINTS.length);
  });

  test("debitAccountHolder handler normalises split amounts", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({}), captured) });
    const tool = tools.find((t) => t.name === "debitAccountHolder");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      accountHolderCode: "AH123",
      amount: { currency: "USD", value: 6200 },
      bankAccountUUID: "bank-uuid",
      merchantAccount: "MerchantAccount",
      splits: [{ account: "A1", amount: { currency: "USD", value: 6000 }, reference: "r1", type: "Commission" }],
    });
    expect(JSON.parse(lastCall(captured).body ?? "{}")).toEqual({
      accountHolderCode: "AH123",
      amount: { currency: "USD", value: 6200 },
      bankAccountUUID: "bank-uuid",
      merchantAccount: "MerchantAccount",
      splits: [{ account: "A1", amount: { currency: "USD", value: 6000 }, reference: "r1", type: "Commission" }],
    });
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(accountHolderBalanceInput.safeParse({}).success).toBe(false);
    expect(accountHolderBalanceInput.safeParse({ accountHolderCode: "AH123", unexpected: true }).success).toBe(false);
    expect(accountHolderBalanceInput.safeParse({ accountHolderCode: "AH123" }).success).toBe(true);
    expect(transferFundsInput.safeParse({ amount: { currency: "EUR", value: 1 } }).success).toBe(false);
    expect(transferFundsInput.safeParse({
      amount: { currency: "EURO", value: 1 },
      destinationAccountCode: "D1",
      sourceAccountCode: "S1",
      transferCode: "T1",
    }).success).toBe(false);
    expect(debitAccountHolderInput.safeParse({
      accountHolderCode: "AH123",
      amount: { currency: "USD", value: 1 },
      bankAccountUUID: "bank-uuid",
      merchantAccount: "MerchantAccount",
      splits: [],
    }).success).toBe(false);
    expect(debitAccountHolderInput.safeParse({
      accountHolderCode: "AH123",
      amount: { currency: "USD", value: 1 },
      bankAccountUUID: "bank-uuid",
      merchantAccount: "MerchantAccount",
      splits: [{ amount: { value: 1 }, type: "Default" }],
    }).success).toBe(true);
  });

  test("findTool resolves tools by name and MCP_TOOLS is complete", () => {
    expect(MCP_TOOLS.length).toBe(SPEC_ENDPOINTS.length);
    expect(findTool("transferFunds")?.path).toBe("/transferFunds");
    expect(findTool("missing")).toBeUndefined();
  });
});
