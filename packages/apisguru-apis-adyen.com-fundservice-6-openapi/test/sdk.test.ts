import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  FundClient,
  SDK_ENDPOINTS,
  createFundClient,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createMcpServer, createMcpTools } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const EXPECTED = [
  "POST /accountHolderBalance",
  "POST /accountHolderTransactionList",
  "POST /debitAccountHolder",
  "POST /payoutAccountHolder",
  "POST /refundFundsTransfer",
  "POST /refundNotPaidOutTransfers",
  "POST /setupBeneficiary",
  "POST /transferFunds",
];

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual([...EXPECTED].sort());
    const operations = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(operations.size).toBe(SDK_ENDPOINTS.length);
  });

  test("default base url targets the Fund v6 service", () => {
    expect(DEFAULT_BASE_URL).toBe("https://cal-test.adyen.com/cal/services/Fund/v6");
  });
});

describe("FundClient", () => {
  test("posts account holder balance request with API key auth", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({
        pspReference: "1",
        resultCode: "Success",
        totalBalance: { balance: [{ currency: "EUR", value: 100 }] },
      })
    );
    const client = new FundClient({ fetch, apiKey: "test-api-key" });
    const response = await client.accountHolderBalance({ accountHolderCode: "AH1" });

    expect(response.resultCode).toBe("Success");
    expect(response.totalBalance?.balance?.[0]?.value).toBe(100);
    expect(calls.length).toBe(1);
    const call = calls[0]!;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/accountHolderBalance`);
    expect(call.headers.get("X-API-Key")).toBe("test-api-key");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ accountHolderCode: "AH1" });
  });

  test("uses basic auth when username and password are configured", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ pspReference: "2", resultCode: "Success" })
    );
    const client = createFundClient({
      fetch,
      username: "ws@Company.Test",
      password: "secret",
      baseUrl: DEFAULT_BASE_URL,
    });
    const response = await client.transferFunds({
      amount: { currency: "EUR", value: 2000 },
      destinationAccountCode: "190324759",
      sourceAccountCode: "100000000",
      transferCode: "TransferCode_1",
    });

    expect(response.pspReference).toBe("2");
    const call = calls[0]!;
    expect(call.url).toBe(`${DEFAULT_BASE_URL}/transferFunds`);
    expect(call.headers.get("Authorization")).toBe(`Basic ${btoa("ws@Company.Test:secret")}`);
    expect(call.headers.get("X-API-Key")).toBeNull();
  });

  test("retries on 503 and succeeds on a later attempt", async () => {
    const { fetch, calls } = mockFetch((_call, index) => {
      if (index === 0) {
        return jsonResponse({ status: 503, message: "Service Unavailable" }, 503);
      }
      return jsonResponse({ pspReference: "3", resultCode: "Success" });
    });
    const client = new FundClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const response = await client.payoutAccountHolder({
      accountCode: "118731451",
      accountHolderCode: "AH1",
    });

    expect(response.pspReference).toBe("3");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError with status and body on a 400 response", async () => {
    const { fetch } = mockFetch(() =>
      jsonResponse({ errorCode: "702", errorType: "validation", message: "Unexpected input", status: 400 }, 400)
    );
    const client = new FundClient({ fetch, maxRetries: 0 });
    const error = await client
      .refundFundsTransfer({
        amount: { currency: "EUR", value: 1000 },
        originalReference: "PSP1",
      })
      .then(() => null)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as { errorCode?: string }).errorCode).toBe("702");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new FundClient({ fetch, headers: { "X-Evil": "value\r\nInjected: 1" } });
    expect(client.setupBeneficiary({ destinationAccountCode: "D", sourceAccountCode: "S" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("raises ApiError on malformed JSON from a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new FundClient({ fetch, maxRetries: 0 });
    const error = await client
      .refundNotPaidOutTransfers({ accountCode: "A", accountHolderCode: "AH1" })
      .then(() => null)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(200);
  });

  test("rejects SSRF via a non-http base url protocol", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new FundClient({ fetch, baseUrl: "file:///etc/passwd" });
    expect(client.debitAccountHolder({
      accountHolderCode: "AH1",
      amount: { currency: "USD", value: 6200 },
      bankAccountUUID: "uuid",
      merchantAccount: "M1",
      splits: [{ amount: { value: 6200 }, type: "Default" }],
    })).rejects.toThrow("Unsupported protocol: file:");
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per OpenAPI endpoint with method, path, schema and handler", () => {
    const summary = MCP_TOOLS.map((tool) => ({
      method: tool.method,
      path: tool.path,
      hasSchema: typeof tool.inputSchema.safeParse === "function",
      hasHandler: typeof tool.handler === "function",
    }));
    expect(summary.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual([...EXPECTED].sort());
    for (const entry of summary) {
      expect(entry.hasSchema).toBe(true);
      expect(entry.hasHandler).toBe(true);
    }
  });

  test("strict schemas reject unknown fields and missing required values", () => {
    const transferTool = MCP_TOOLS.find((tool) => tool.name === "transferFunds")!;
    const unknownField = transferTool.inputSchema.safeParse({
      amount: { currency: "EUR", value: 100 },
      destinationAccountCode: "D",
      sourceAccountCode: "S",
      transferCode: "T",
      unexpected: true,
    });
    expect(unknownField.success).toBe(false);

    const missingTransferCode = transferTool.inputSchema.safeParse({
      amount: { currency: "EUR", value: 100 },
      destinationAccountCode: "D",
      sourceAccountCode: "S",
    });
    expect(missingTransferCode.success).toBe(false);

    const badCurrency = transferTool.inputSchema.safeParse({
      amount: { currency: "EURO", value: 100 },
      destinationAccountCode: "D",
      sourceAccountCode: "S",
      transferCode: "T",
    });
    expect(badCurrency.success).toBe(false);

    const valid = transferTool.inputSchema.safeParse({
      amount: { currency: "EUR", value: 100 },
      destinationAccountCode: "D",
      sourceAccountCode: "S",
      transferCode: "T",
    });
    expect(valid.success).toBe(true);
  });

  test("handler executes the SDK call against the mock transport", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ accountTransactionLists: [{ accountCode: "A1", hasNextPage: false }] })
    );
    const tools = createMcpTools(new FundClient({ fetch }));
    const listTool = tools.find((tool) => tool.name === "accountHolderTransactionList")!;
    const result = await listTool.handler({
      accountHolderCode: "AH1",
      transactionStatuses: ["Credited"],
    });

    expect((result as { accountTransactionLists?: unknown[] }).accountTransactionLists?.length).toBe(1);
    expect(calls[0]!.url).toBe(`${DEFAULT_BASE_URL}/accountHolderTransactionList`);
    expect(JSON.parse(calls[0]!.body ?? "{}")).toEqual({
      accountHolderCode: "AH1",
      transactionStatuses: ["Credited"],
    });
  });

  test("callTool returns an error result for invalid input and a text result for success", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ resultCode: "Success", pspReference: "9" }));
    const server = createMcpServer({ fetch });

    const invalid = await server.call("setupBeneficiary", { sourceAccountCode: "" });
    expect(invalid.isError).toBe(true);

    const unknown = await server.call("doesNotExist", {});
    expect(unknown.isError).toBe(true);

    const ok = await callTool(server.tools, "setupBeneficiary", {
      destinationAccountCode: "128952522",
      sourceAccountCode: "134498192",
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]!.text)).toEqual({ resultCode: "Success", pspReference: "9" });
  });
});
