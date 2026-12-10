import { describe, expect, test } from "bun:test";
import { matchesTemplate } from "./template-match.js";
import {
  ApiError,
  SDK_ENDPOINTS,
  CustomerCreditClient,
  createClient,
  type Account,
  type InvoicesPage,
  type StoreConfig,
} from "../src/client.js";
import { MCP_TOOLS, createMcpServer, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
  contentType: string | null;
  body: string | null;
  appKey: string | null;
  appToken: string | null;
}

const ACCOUNT: Account = {
  account: "ambienteqa",
  balance: 220,
  creditLimit: 240,
  description: "",
  document: "12345677811",
  documentType: "CPF",
  email: "test@test.com",
  lastUpdate: "2017-07-06T01:57:39.4317119Z",
};

const INVOICES: InvoicesPage = {
  data: [
    {
      id: "f9a056cb63f5417fb900ed5128bc1b15",
      status: "Opened",
      value: 240,
      checkingAccountId: "12345677811_CPF",
      createdAt: "2017-07-06T01:57:58",
      updatedAt: "2017-07-06T01:57:58",
      paymentLink: "",
      originalDueDate: "2017-08-05T01:57:58",
      dueDate: "2017-08-05T01:57:58",
      description: "Invoice from debit of 240.0M. Installment 1/1",
      observation: "",
    },
  ],
  summary: { count: 1, total: 240 },
};

const STORE_CONFIG: StoreConfig = {
  dailyInterestRate: 0.2,
  invoicePostponementLimit: 2,
  taxRate: 0.4,
  tolerancePercent: 0.35,
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? "" : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      accept: headers.get("Accept"),
      contentType: headers.get("Content-Type"),
      body: typeof init?.body === "string" ? init.body : null,
      appKey: headers.get("X-VTEX-API-AppKey"),
      appToken: headers.get("X-VTEX-API-AppToken"),
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 26 OpenAPI operations without duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(26);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /api/creditcontrol/accounts");
    expect(keys).toContain("PUT /api/creditcontrol/accounts/{creditAccountId}/transactions/{transactionId}/settlement");
  });

  test("MCP_TOOLS mirrors every SDK endpoint with strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
    expect(findTool("customer_credit_get_account")?.path).toBe("/api/creditcontrol/accounts/{creditAccountId}");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("CustomerCreditClient", () => {
  test("getAccountById interpolates the path parameter and sends default headers", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getAccountById("12345677811_CPF");

    expect(result.creditLimit).toBe(240);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/creditcontrol/accounts/12345677811_CPF");
  });

  test("searchAllInvoices sends every defined query parameter and skips undefined ones", async () => {
    const mock = makeFetch([jsonResponse(INVOICES), jsonResponse(INVOICES)]);
    const client = new CustomerCreditClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.searchAllInvoices({ status: "Paid", value: 101.22, creditAccountId: "B75F0" });
    await client.searchAllInvoices({ from: "0", to: "10" });

    const first = new URL(mock.calls[0]?.url ?? "");
    expect(first.pathname).toBe("/api/creditcontrol/invoices");
    expect(first.searchParams.get("status")).toBe("Paid");
    expect(first.searchParams.get("value")).toBe("101.22");
    expect(first.searchParams.get("creditAccountId")).toBe("B75F0");
    expect(first.searchParams.has("from")).toBe(false);

    const second = new URL(mock.calls[1]?.url ?? "");
    expect(second.searchParams.get("from")).toBe("0");
    expect(second.searchParams.get("to")).toBe("10");
    expect(second.searchParams.has("status")).toBe(false);
  });

  test("openAccount posts a JSON body and returns the created identifier", async () => {
    const mock = makeFetch([jsonResponse("76655291437_CPF")]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const body = {
      document: "99999999999",
      documentType: "CPF",
      email: "email@domain.com",
      creditLimit: "500",
      description: "example",
      tolerance: "1",
    };
    const id = await client.openAccount(body);

    expect(id).toBe("76655291437_CPF");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
  });

  test("saveStoreConfig sends the configuration and parses the saved response", async () => {
    const mock = makeFetch([jsonResponse(STORE_CONFIG)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const config = {
      automaticCheckingAccountCreationEnabled: false,
      dailyInterestRate: "0.4",
      defaultCreditValue: "150.0",
      invoicePostponementLimit: "2",
      maxPostponementDays: "3",
      maxPreAuthorizationGrowthRate: "0.1",
      myCreditsEnabled: true,
      postponementEnabled: false,
      taxRate: "0.4",
      toleranceEnabled: true,
    };
    const saved = await client.saveStoreConfig(config);

    expect(saved.tolerancePercent).toBe(0.35);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(config);
  });

  test("appKey and appToken are sent as VTEX authentication headers", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const client = createClient({ fetch: mock.fetch, appKey: "key-1", appToken: "token-1" });
    await client.getAccountById("abc");

    expect(mock.calls[0]?.appKey).toBe("key-1");
    expect(mock.calls[0]?.appToken).toBe("token-1");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(ACCOUNT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test", baseDelayMs: 1 });
    const account = await client.getAccountById("abc");

    expect(account.account).toBe("ambienteqa");
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test", baseDelayMs: 1 });

    await expect(client.getAccountById("abc")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a non-http base URL and a missing path parameter before any request", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const ftpClient = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });
    await expect(ftpClient.getAccountById("abc")).rejects.toThrow("Unsupported protocol");

    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    expect(() => client.getAccountById("")).toThrow("Missing path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getAccountById("abc")).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls its own endpoint", async () => {
    const responses = MCP_TOOLS.map(() => jsonResponse({ ok: true }));
    const mock = makeFetch(responses);
    const server = createMcpServer({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const argsByTool: Record<string, unknown> = {
      customer_credit_search_all_accounts: {},
      customer_credit_open_account: {
        document: "99999999999",
        documentType: "CPF",
        email: "email@domain.com",
        creditLimit: "500",
        description: "example",
        tolerance: "1",
      },
      customer_credit_open_or_change_account: { accountId: "a1", email: "e@x.test", id: "teste" },
      customer_credit_close_account: {
        creditAccountId: "a1",
        document: "99999999999",
        documentType: "CPF",
        email: "e@x.test",
      },
      customer_credit_get_account: { creditAccountId: "a1" },
      customer_credit_update_account: { creditAccountId: "a1", description: "d", email: "e@x.test" },
      customer_credit_change_credit_limit: { creditAccountId: "a1", value: 10000 },
      customer_credit_add_holder: { creditAccountId: "a1", email: "e@x.test" },
      customer_credit_delete_holder: { creditAccountId: "a1", holderId: "h1" },
      customer_credit_get_account_invoices: { creditAccountId: "a1" },
      customer_credit_cancel_invoice: { creditAccountId: "a1", invoiceId: "i1" },
      customer_credit_get_invoice: { creditAccountId: "a1", invoiceId: "i1" },
      customer_credit_change_invoice: {
        creditAccountId: "a1",
        invoiceId: "i1",
        friendlyId: "f1",
        status: "Paid",
        observation: "obs",
        paymentLink: "https://pay.test",
      },
      customer_credit_pay_invoice: { creditAccountId: "a1", invoiceId: "i1", value: "240" },
      customer_credit_postpone_invoice: { creditAccountId: "a1", invoiceId: "i1", dueDays: "5" },
      customer_credit_get_statements: { creditAccountId: "a1" },
      customer_credit_decrease_balance: { creditAccountId: "a1", statementId: "s1", value: "-490.0" },
      customer_credit_change_tolerance: { creditAccountId: "a1", value: 0.2 },
      customer_credit_create_pre_authorization: {
        creditAccountId: "a1",
        value: "490.0",
        settle: false,
        installments: "1",
        expirationDate: "2024-01-01T00:00:00Z",
      },
      customer_credit_cancel_pre_authorization: { creditAccountId: "a1", transactionId: "t1" },
      customer_credit_create_pre_authorization_with_id: {
        creditAccountId: "a1",
        transactionId: "t1",
        value: "20.0",
        settle: false,
        installments: "1",
        expirationDate: "2024-01-01T00:00:00Z",
      },
      customer_credit_refund_settlement: { creditAccountId: "a1", transactionId: "t1", value: "20" },
      customer_credit_create_or_update_settlement: { creditAccountId: "a1", transactionId: "t1", value: "490.0" },
      customer_credit_search_all_invoices: { status: "Paid" },
      customer_credit_get_store_config: {},
      customer_credit_save_store_config: {
        automaticCheckingAccountCreationEnabled: false,
        dailyInterestRate: "0.4",
        defaultCreditValue: "150.0",
        invoicePostponementLimit: "2",
        maxPostponementDays: "3",
        maxPreAuthorizationGrowthRate: "0.1",
        myCreditsEnabled: true,
        postponementEnabled: false,
        taxRate: "0.4",
        toleranceEnabled: true,
      },
    };

    for (const entry of MCP_TOOLS) {
      expect(argsByTool[entry.name]).toBeDefined();
      const result = await server.callTool(entry.name, argsByTool[entry.name]);
      expect(result).toBeDefined();
    }

    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    MCP_TOOLS.forEach((entry, index) => {
      const call = mock.calls[index];
      expect(call?.method).toBe(entry.method);
      expect(matchesTemplate(new URL(call?.url ?? "https://x.test").pathname, entry.path)).toBe(true);
    });
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const tools = createTools(new CustomerCreditClient({ fetch: mock.fetch }));
    const getAccount = tools.find((entry) => entry.name === "customer_credit_get_account");
    expect(getAccount).toBeDefined();

    await expect(getAccount?.handler({})).rejects.toThrow();
    await expect(getAccount?.handler({ creditAccountId: "a1", unknown: 1 })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(ACCOUNT)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });
});
