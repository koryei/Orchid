import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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

const ids = {
  companyId: "8a210b68-6988-11ed-a1eb-0242ac120002",
  connectionId: "2e9d2c44-f675-40ba-8049-353bfcb5e171",
  accountId: "acc-002",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /companies/{companyId}/connections/{connectionId}/connectionInfo/bankFeedAccounts",
      "PUT /companies/{companyId}/connections/{connectionId}/connectionInfo/bankFeedAccounts",
      "PATCH /companies/{companyId}/connections/{connectionId}/connectionInfo/bankFeedAccounts/{accountId}",
      "GET /companies/{companyId}/connections/{connectionId}/data/bankAccounts/{accountId}/bankTransactions",
      "GET /companies/{companyId}/connections/{connectionId}/options/bankAccounts/{accountId}/bankTransactions",
      "POST /companies/{companyId}/connections/{connectionId}/push/bankAccounts/{accountId}/bankTransactions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBankFeedAccounts interpolates path params and encodes Basic auth", async () => {
    const accounts = [{ id: "acc-002", accountName: "account-081", currency: "GBP" }];
    const { fetch, calls } = mockFetch(() => json(accounts));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.listBankFeedAccounts(ids);
    expect(result).toEqual(accounts);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://api.codat.io/companies/${ids.companyId}/connections/${ids.connectionId}/connectionInfo/bankFeedAccounts`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("secret-key")}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createBankFeedAccounts PUTs a JSON body", async () => {
    const body = [{ id: "acc-002" }];
    const { fetch, calls } = mockFetch(() => json(body));
    const client = createClient({ fetch });
    await client.createBankFeedAccounts({ ...ids, body });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(body);
  });

  test("updateBankFeedAccount PATCHes the account path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "acc-002", status: "pending" }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateBankFeedAccount({ ...ids, body: { id: "acc-002" } });
    expect(updated.status).toBe("pending");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toContain(`/connectionInfo/bankFeedAccounts/${ids.accountId}`);
  });

  test("listBankAccountTransactions sends paging and ordering query params", async () => {
    const payload = {
      results: [],
      pageNumber: 1,
      pageSize: 100,
      totalResults: 0,
      _links: { self: { href: "/self" }, current: { href: "/current" } },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listBankAccountTransactions({
      ...ids,
      page: 1,
      pageSize: 50,
      orderBy: "-modifiedDate",
      query: "status=pending",
    });
    expect(result.pageNumber).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/companies/${ids.companyId}/connections/${ids.connectionId}/data/bankAccounts/${ids.accountId}/bankTransactions`
    );
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(url.searchParams.get("orderBy")).toBe("-modifiedDate");
    expect(url.searchParams.get("query")).toBe("status=pending");
  });

  test("getCreateBankAccountModel returns push options", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ displayName: "Bank transactions", required: true, type: "Object" })
    );
    const client = new OrchidClient({ fetch });
    const model = await client.getCreateBankAccountModel(ids);
    expect(model.type).toBe("Object");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toContain("/options/bankAccounts/acc-002/bankTransactions");
  });

  test("createBankTransactions POSTs the body with push query flags", async () => {
    const response = {
      companyId: ids.companyId,
      pushOperationKey: "push-1",
      dataConnectionKey: ids.connectionId,
      requestedOnUtc: "2023-01-09T14:14:14Z",
      status: "Success",
      statusCode: 200,
      data: { accountId: ids.accountId, transactions: [] },
    };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new OrchidClient({ fetch });
    const result = await client.createBankTransactions({
      ...ids,
      body: { accountId: ids.accountId, transactions: [] },
      allowSyncOnPushComplete: false,
      timeoutInMinutes: 15,
    });
    expect(result.status).toBe("Success");
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("allowSyncOnPushComplete")).toBe("false");
    expect(url.searchParams.get("timeoutInMinutes")).toBe("15");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      accountId: ids.accountId,
      transactions: [],
    });
  });

  test("encodes path params so traversal segments cannot escape the path", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.listBankFeedAccounts({ companyId: "../../etc/passwd", connectionId: "c" });
    expect(calls[0]?.url).toContain("/companies/..%2F..%2Fetc%2Fpasswd/connections/c/");
  });

  test("rejects when a required path parameter is missing", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json([])).fetch });
    await expect(client.listBankFeedAccounts({ companyId: "", connectionId: "c" })).rejects.toThrow(
      "Missing required path parameter: companyId"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json([{ id: "acc-1" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBankFeedAccounts(ids)).resolves.toEqual([{ id: "acc-1" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBankFeedAccounts(ids).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listBankFeedAccounts(ids)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBankFeedAccounts(ids)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBankFeedAccounts(ids, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/companies")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_bank_feed_accounts handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "acc-1" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_bank_feed_accounts");
    if (!tool) {
      throw new Error("list_bank_feed_accounts tool missing");
    }
    const result = await tool.handler({
      companyId: ids.companyId,
      connectionId: ids.connectionId,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"id":"acc-1"}]');
    expect(calls).toHaveLength(1);
  });

  test("update_bank_feed_account validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("update_bank_feed_account", { ...ids, body: { id: "" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("update_bank_feed_account", {
      ...ids,
      body: { id: "acc-002" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_bank_transactions handler forwards the parsed body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ pushOperationKey: "push-1", status: "Pending", statusCode: 202 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_bank_transactions", {
      ...ids,
      body: { accountId: ids.accountId, transactions: [] },
      timeoutInMinutes: 5,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({
      accountId: ids.accountId,
      transactions: [],
    });
  });

  test("list_bank_account_transactions requires a page number", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("list_bank_account_transactions", ids);
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
