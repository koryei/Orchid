import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const paged = <T>(results: T[]): Record<string, unknown> => ({
  results,
  pageNumber: 1,
  pageSize: 100,
  totalResults: results.length,
  _links: { self: { href: "/self" }, current: { href: "/current" } },
});

const companyId = "8a210b68-6988-11ed-a1eb-0242ac120002";
const connectionId = "2e9d2c44-f675-40ba-8049-353bfcb5e171";

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /companies/{companyId}/connections/{connectionId}/data/banking-accountBalances",
      "GET /companies/{companyId}/connections/{connectionId}/data/banking-accounts",
      "GET /companies/{companyId}/connections/{connectionId}/data/banking-accounts/{accountId}",
      "GET /companies/{companyId}/connections/{connectionId}/data/banking-transactionCategories",
      "GET /companies/{companyId}/connections/{connectionId}/data/banking-transactionCategories/{transactionCategoryId}",
      "GET /companies/{companyId}/connections/{connectionId}/data/banking-transactions",
      "GET /companies/{companyId}/connections/{connectionId}/data/banking-transactions/{transactionId}",
      "GET /companies/{companyId}/data/banking-transactions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAccountBalances hits the connection-scoped path with paging params", async () => {
    const balances = [{ accountId: "acc-1", balance: { current: 10 }, date: "2021-03-18T00:00:00" }];
    const { fetch, calls } = mockFetch(() => json(paged(balances)));
    const client = new OrchidClient({ fetch, apiKey: "c2VjcmV0" });
    const result = await client.listAccountBalances({ companyId, connectionId, page: 1, pageSize: 50 });
    expect(result.results).toEqual(balances);
    expect(result.totalResults).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/companies/${companyId}/connections/${connectionId}/data/banking-accountBalances`
    );
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic c2VjcmV0");
  });

  test("listAccounts forwards query and orderBy filters", async () => {
    const accounts = [{ id: "a1", name: "Business Current", type: "Debit" }];
    const { fetch, calls } = mockFetch(() => json(paged(accounts)));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.listAccounts({
      companyId,
      connectionId,
      page: 2,
      query: "status=Active",
      orderBy: "-modifiedDate",
    });
    expect(result.results).toEqual(accounts);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api/companies/${companyId}/connections/${connectionId}/data/banking-accounts`);
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("query")).toBe("status=Active");
    expect(url.searchParams.get("orderBy")).toBe("-modifiedDate");
    expect(url.searchParams.get("pageSize")).toBeNull();
  });

  test("getAccount percent-encodes the accountId path parameter", async () => {
    const account = { id: "a1", name: "Savings" };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch });
    const result = await client.getAccount({ companyId, connectionId, accountId: "acct 1" });
    expect(result).toEqual(account);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/companies/${companyId}/connections/${connectionId}/data/banking-accounts/acct%201`
    );
  });

  test("listTransactionCategories and getTransactionCategory decode category payloads", async () => {
    const categories = [{ id: "auto-and-transport", name: "Auto & Transport", hasChildren: true }];
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/auto-and-transport") ? json(categories[0]) : json(paged(categories))
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listTransactionCategories({ companyId, connectionId, page: 1 });
    expect(list.results).toEqual(categories);
    const single = await client.getTransactionCategory({
      companyId,
      connectionId,
      transactionCategoryId: "auto-and-transport",
    });
    expect(single.name).toBe("Auto & Transport");
    expect(calls).toHaveLength(2);
  });

  test("listTransactions, getTransaction and listBankTransactions route correctly", async () => {
    const txns = [{ id: "t1", accountId: "a1", currency: "GBP", amount: 12.5, description: "Coffee" }];
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/banking-transactions/t1") ? json(txns[0]) : json(paged(txns))
    );
    const client = new OrchidClient({ fetch });
    expect((await client.listTransactions({ companyId, connectionId, page: 1 })).results).toEqual(txns);
    expect((await client.getTransaction({ companyId, connectionId, transactionId: "t1" })).id).toBe("t1");
    expect((await client.listBankTransactions({ companyId, page: 1 })).results).toEqual(txns);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`/companies/${companyId}/data/banking-transactions`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(paged([]))
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBankTransactions({ companyId, page: 1 })).resolves.toMatchObject({
      results: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAccounts({ companyId, connectionId, page: 1 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAccounts({ companyId, connectionId, page: 1 })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAccounts({ companyId, connectionId, page: 1 })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAccounts({ companyId, connectionId, page: 1 }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps every URL on the configured origin", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/companies/x")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "https://api.codat.io" });
    const url = client.buildUrl("/companies/../../evil.test/steal", { page: 1 });
    expect(url.origin).toBe("https://api.codat.io");
    expect(url.pathname).toBe("/evil.test/steal");
    expect(url.searchParams.get("page")).toBe("1");
  });

  test("rejects path traversal and CRLF injection in path params and headers", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getAccount({ companyId, connectionId, accountId: "../escape" })).rejects.toThrow(
      "Unsafe path parameter: accountId"
    );
    const injected = new OrchidClient({ headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(injected.listBankTransactions({ companyId, page: 1 })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_accounts handler executes the SDK call with parsed input", async () => {
    const { fetch, calls } = mockFetch(() => json(paged([{ id: "a1", name: "Main" }])));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_accounts");
    if (!tool) {
      throw new Error("list_accounts tool missing");
    }
    const result = await tool.handler({ companyId, connectionId, page: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").results).toEqual([{ id: "a1", name: "Main" }]);
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_account", { companyId, connectionId });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_account", { companyId, connectionId, accountId: "a1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("every tool handler is executable against a mock transport", async () => {
    const { fetch } = mockFetch(() => json(paged([])));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const inputs: Record<string, unknown> = {
      list_account_balances: { companyId, connectionId, page: 1 },
      list_accounts: { companyId, connectionId, page: 1 },
      get_account: { companyId, connectionId, accountId: "a1" },
      list_transaction_categories: { companyId, connectionId, page: 1 },
      get_transaction_category: { companyId, connectionId, transactionCategoryId: "c1" },
      list_transactions: { companyId, connectionId, page: 1 },
      get_transaction: { companyId, connectionId, transactionId: "t1" },
      list_bank_transactions: { companyId, page: 1 },
    };
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    for (const tool of server.tools) {
      const result = await server.callTool(tool.name, inputs[tool.name]);
      expect(result.isError).toBeUndefined();
    }
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
