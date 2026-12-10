import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  FundApiClient,
  FundApiError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import {
  MCP_TOOLS,
  accountHolderBalanceInput,
  createMcpTools,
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

function capturedAt(captured: Captured[], index: number): Captured {
  const call = captured[index];
  if (!call) throw new Error(`expected a captured request at index ${index}`);
  return call;
}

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

describe("FundApiClient", () => {
  test("accountHolderBalance posts JSON to the default base URL with an API key", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      apiKey: "test-key",
      fetch: mockFetch(
        () => jsonResponse({ pspReference: "1", resultCode: "Success", totalBalance: { balance: [] } }),
        captured
      ),
    });
    const result = await client.accountHolderBalance({ accountHolderCode: "AH" });
    expect(result.resultCode).toBe("Success");
    const call = capturedAt(captured, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/accountHolderBalance`);
    expect(call.headers.get("X-API-Key")).toBe("test-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ accountHolderCode: "AH" });
  });

  test("accountHolderTransactionList forwards pagination and status filters", async () => {
    const captured: Captured[] = [];
    const client = new FundApiClient({
      baseUrl: "https://example.test/cal/services/Fund/v5/",
      basicAuth: "user:pass",
      fetch: mockFetch(() => jsonResponse({ resultCode: "Success", accountTransactionLists: [] }), captured),
    });
    const body = {
      accountHolderCode: "AH",
      transactionListsPerAccount: [{ accountCode: "123", page: 1 }],
      transactionStatuses: ["PendingCredit", "Credited"] as const,
    };
    const result = await client.accountHolderTransactionList({
      ...body,
      transactionStatuses: ["PendingCredit", "Credited"],
    });
    expect(result.accountTransactionLists).toEqual([]);
    const call = capturedAt(captured, 0);
    expect(call.url).toBe("https://example.test/cal/services/Fund/v5/accountHolderTransactionList");
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
    expect(JSON.parse(call.body ?? "{}")).toEqual(body);
  });

  test("debitAccountHolder sends split instructions", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ pspReference: "881", resultCode: "Received" }), captured),
    });
    const result = await client.debitAccountHolder({
      accountHolderCode: "AH",
      amount: { currency: "USD", value: 6200 },
      bankAccountUUID: "uuid-1",
      merchantAccount: "Merchant",
      splits: [{ amount: { value: 6000 }, type: "MarketPlace", reference: "ref-1" }],
    });
    expect(result.pspReference).toBe("881");
    const call = capturedAt(captured, 0);
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/debitAccountHolder`);
    expect(JSON.parse(call.body ?? "{}").splits).toEqual([
      { amount: { value: 6000 }, type: "MarketPlace", reference: "ref-1" },
    ]);
  });

  test("payoutAccountHolder sends a one-off payout", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ resultCode: "Success", payoutSpeed: "STANDARD" }), captured),
    });
    const result = await client.payoutAccountHolder({
      accountCode: "118731451",
      accountHolderCode: "AH",
      amount: { currency: "EUR", value: 99792 },
      payoutSpeed: "STANDARD",
    });
    expect(result.payoutSpeed).toBe("STANDARD");
    const call = capturedAt(captured, 0);
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/payoutAccountHolder`);
    expect(JSON.parse(call.body ?? "{}").accountCode).toBe("118731451");
  });

  test("refundFundsTransfer and refundNotPaidOutTransfers hit their own paths", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch((_c, call) => jsonResponse({ resultCode: call === 1 ? "Success" : "Received" }), captured),
    });
    const refund = await client.refundFundsTransfer({
      amount: { currency: "EUR", value: 1000 },
      originalReference: "PSP-1",
    });
    const notPaidOut = await client.refundNotPaidOutTransfers({
      accountCode: "189184578",
      accountHolderCode: "AH",
    });
    expect(refund.resultCode).toBe("Success");
    expect(notPaidOut.resultCode).toBe("Received");
    expect(capturedAt(captured, 0).url).toBe(`${DEFAULT_BASE_URL}/refundFundsTransfer`);
    expect(capturedAt(captured, 1).url).toBe(`${DEFAULT_BASE_URL}/refundNotPaidOutTransfers`);
  });

  test("setupBeneficiary and transferFunds post their payloads", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured),
    });
    await client.setupBeneficiary({ sourceAccountCode: "134498192", destinationAccountCode: "128952522" });
    await client.transferFunds({
      amount: { currency: "EUR", value: 2000 },
      destinationAccountCode: "190324759",
      sourceAccountCode: "100000000",
      transferCode: "TransferCode_1",
    });
    expect(capturedAt(captured, 0).url).toBe(`${DEFAULT_BASE_URL}/setupBeneficiary`);
    expect(capturedAt(captured, 1).url).toBe(`${DEFAULT_BASE_URL}/transferFunds`);
    expect(JSON.parse(capturedAt(captured, 1).body ?? "{}").transferCode).toBe("TransferCode_1");
  });

  test("throws FundApiError for a non-retryable client error", async () => {
    const client = createClient({
      maxRetries: 3,
      baseDelayMs: 1,
      fetch: mockFetch(() => jsonResponse({ errorCode: "000", status: 403 }, 403)),
    });
    const error = await client
      .accountHolderBalance({ accountHolderCode: "AH" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FundApiError);
    expect((error as FundApiError).status).toBe(403);
  });

  test("retries 503 responses and then succeeds", async () => {
    const captured: Captured[] = [];
    const client = createClient({
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        (_c, call) => (call < 3 ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse({ resultCode: "Success" })),
        captured
      ),
    });
    const result = await client.transferFunds({
      amount: { currency: "EUR", value: 1 },
      destinationAccountCode: "2",
      sourceAccountCode: "1",
      transferCode: "code",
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
    const error = await client.setupBeneficiary({ sourceAccountCode: "1", destinationAccountCode: "2" }).catch(
      (e: unknown) => e
    );
    expect(error).toBeInstanceOf(FundApiError);
    expect((error as FundApiError).status).toBe(502);
    expect(captured.length).toBe(2);
  });

  test("aborts requests that exceed the timeout", async () => {
    const slowFetch = ((_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ timeoutMs: 5, maxRetries: 0, fetch: slowFetch });
    const error = await client.accountHolderBalance({ accountHolderCode: "AH" }).catch((e: unknown) => e);
    expect((error as Error).message).toBe("aborted");
  });

  test("rejects malformed JSON success payloads", async () => {
    const client = createClient({ fetch: mockFetch(() => new Response("{not-json", { status: 200 })) });
    const error = await client.payoutAccountHolder({ accountCode: "1", accountHolderCode: "AH" }).catch(
      (e: unknown) => e
    );
    expect(error).toBeInstanceOf(FundApiError);
    expect((error as FundApiError).status).toBe(200);
  });

  test("blocks CRLF header injection and non-http base URLs", async () => {
    const injecting = createClient({
      apiKey: "key\r\nX-Injected: 1",
      fetch: mockFetch(() => jsonResponse({})),
    });
    const injectionError = await injecting.accountHolderBalance({ accountHolderCode: "AH" }).catch((e: unknown) => e);
    expect((injectionError as Error).message).toContain("CRLF");

    const fileClient = createClient({ baseUrl: "file:///etc/passwd", fetch: mockFetch(() => jsonResponse({})) });
    const protocolError = await fileClient.accountHolderBalance({ accountHolderCode: "AH" }).catch((e: unknown) => e);
    expect((protocolError as Error).message).toContain("Unsupported protocol");
  });
});

describe("MCP tools", () => {
  test("accountHolderBalance handler validates input and returns the SDK response", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({
      fetch: mockFetch(() => jsonResponse({ resultCode: "Success", pspReference: "42" }), captured),
    });
    const tool = tools.find((t) => t.name === "accountHolderBalance");
    if (!tool) throw new Error("tool missing");
    const result = (await tool.handler({ accountHolderCode: "AH" })) as { resultCode?: string };
    expect(result.resultCode).toBe("Success");
    expect(captured.length).toBe(1);
    expect(JSON.parse(capturedAt(captured, 0).body ?? "{}")).toEqual({ accountHolderCode: "AH" });
  });

  test("transferFunds handler forwards every field", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({ resultCode: "Success" }), captured) });
    const tool = tools.find((t) => t.name === "transferFunds");
    if (!tool) throw new Error("tool missing");
    await tool.handler({
      amount: { currency: "EUR", value: 2000 },
      destinationAccountCode: "190324759",
      merchantReference: "ref",
      sourceAccountCode: "100000000",
      transferCode: "TransferCode_1",
    });
    expect(JSON.parse(capturedAt(captured, 0).body ?? "{}")).toEqual({
      amount: { currency: "EUR", value: 2000 },
      destinationAccountCode: "190324759",
      merchantReference: "ref",
      sourceAccountCode: "100000000",
      transferCode: "TransferCode_1",
    });
  });

  test("strict schemas reject unknown keys and missing required fields", () => {
    expect(accountHolderBalanceInput.safeParse({}).success).toBe(false);
    expect(accountHolderBalanceInput.safeParse({ accountHolderCode: "AH", unexpected: true }).success).toBe(false);
    expect(transferFundsInput.safeParse({ amount: { currency: "EUR", value: 1 } }).success).toBe(false);
    expect(
      transferFundsInput.safeParse({
        amount: { currency: "EURO", value: 1 },
        destinationAccountCode: "2",
        sourceAccountCode: "1",
        transferCode: "code",
      }).success
    ).toBe(false);
    expect(
      transferFundsInput.safeParse({
        amount: { currency: "EUR", value: 1 },
        destinationAccountCode: "2",
        sourceAccountCode: "1",
        transferCode: "code",
      }).success
    ).toBe(true);
  });

  test("handlers reject invalid input before any HTTP call", async () => {
    const captured: Captured[] = [];
    const tools = createMcpTools({ fetch: mockFetch(() => jsonResponse({}), captured) });
    const tool = tools.find((t) => t.name === "debitAccountHolder");
    if (!tool) throw new Error("tool missing");
    const error = await tool.handler({ accountHolderCode: "AH" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(captured.length).toBe(0);
  });

  test("findTool resolves tools by name", () => {
    expect(MCP_TOOLS.length).toBe(8);
    expect(findTool("transferFunds")?.path).toBe("/transferFunds");
    expect(findTool("missing")).toBeUndefined();
  });
});
