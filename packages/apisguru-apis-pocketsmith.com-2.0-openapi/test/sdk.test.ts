import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PocketSmithClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const baseUrl = "https://sandbox.pocketsmith.test/v2";

describe("SDK endpoint manifest", () => {
  test("declares 56 unique operations covering every OpenAPI path", () => {
    expect(SDK_ENDPOINTS.length).toBe(56);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(56);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(keys.has("GET /me")).toBe(true);
    expect(keys.has("DELETE /transactions/{transaction_id}/attachments/{attachment_id}")).toBe(true);
  });
});

describe("PocketSmithClient", () => {
  test("gets an account and parses the JSON body", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: 42, title: "Bank of Foo" }) }]);
    const client = createClient({ baseUrl, fetch });
    const account = await client.getAccount(42);
    expect(account.title).toBe("Bank of Foo");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/accounts/42");
  });

  test("lists transactions with query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([{ id: 1, amount: 5 }]) }]);
    const client = createClient({ baseUrl, fetch });
    const transactions = await client.listUserTransactions(42, {
      start_date: "2016-11-01",
      end_date: "2016-11-30",
      type: "debit",
      page: 3,
    });
    expect(transactions.length).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/users/42/transactions");
    expect(url.searchParams.get("start_date")).toBe("2016-11-01");
    expect(url.searchParams.get("type")).toBe("debit");
    expect(url.searchParams.get("page")).toBe("3");
    expect(url.searchParams.has("search")).toBe(false);
  });

  test("creates a transaction with a JSON body", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ id: 7, payee: "Tex Otago" }) }]);
    const client = new PocketSmithClient({ baseUrl, fetch });
    const created = await client.createTransaction(42, { payee: "Tex Otago", amount: -11.5, date: "2018-02-27" });
    expect(created.id).toBe(7);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      payee: "Tex Otago",
      amount: -11.5,
      date: "2018-02-27",
    });
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "a b" }) }]);
    const client = createClient({ baseUrl, fetch });
    await client.getCurrency("a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/currencies/a%20b");
    expect(() => buildUrl(baseUrl, "/accounts/{id}", { id: "../admin" })).toThrow();
    expect(() => buildUrl(baseUrl, "/accounts/{id}", {})).toThrow("Missing path parameter");
  });

  test("keeps comma-separated category IDs readable in the path", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([]) }]);
    const client = createClient({ baseUrl, fetch });
    await client.listCategoryTransactions("42,43");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/categories/42,43/transactions");
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify([{ identifier: "Pacific/Auckland" }]) },
    ]);
    const client = createClient({ baseUrl, fetch, baseDelayMs: 1 });
    const zones = await client.listTimeZones();
    expect(zones.length).toBe(1);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ error: "Not Found" }) }]);
    const client = createClient({ baseUrl, fetch, baseDelayMs: 1 });
    const failure = client.getAccount(999);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("sends the developer key header and handles 204 responses", async () => {
    const { fetch, calls } = mockFetch([{ status: 204, body: "" }]);
    const client = createClient({ baseUrl, fetch, developerKey: "secret-key" });
    const result = await client.deleteTransaction(42);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("x-developer-key")).toBe("secret-key");
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getAuthorisedUser()).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: 42, login: "sampleuser69" }) }]);
    const context = createToolContext({ baseUrl, fetch });
    const result = await callTool("pocketsmith_getUser", { id: 42 }, context);
    expect(result).toEqual({ id: 42, login: "sampleuser69" });
    expect(calls[0]?.url.endsWith("/users/42")).toBe(true);
  });

  test("passes query parameters through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([]) }]);
    const context = createToolContext({ baseUrl, fetch });
    await callTool(
      "pocketsmith_listTransactionAccountTransactions",
      { id: 42, start_date: "2016-11-01", needs_review: 1 },
      context
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/transaction_accounts/42/transactions");
    expect(url.searchParams.get("start_date")).toBe("2016-11-01");
    expect(url.searchParams.get("needs_review")).toBe("1");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({
      baseUrl,
      fetch: mockFetch([{ body: "{}" }]).fetch,
    });
    await expect(callTool("pocketsmith_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("pocketsmith_getAccount", { id: -1 }, context)).rejects.toThrow();
    await expect(callTool("pocketsmith_listCurrencies", { extra: 1 }, context)).rejects.toThrow();
  });

  test("creates a scenario event through the tool registry", async () => {
    const { fetch, calls } = mockFetch([{ status: 201, body: JSON.stringify({ id: "42-1601942400" }) }]);
    const context = createToolContext({ baseUrl, fetch });
    const event = await callTool(
      "pocketsmith_createScenarioEvent",
      { id: 42, event: { amount: 11.5, category_id: 3, date: "2020-10-27", repeat_type: "weekly" } },
      context
    );
    expect((event as { id: string }).id).toBe("42-1601942400");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.endsWith("/scenarios/42/events")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}").repeat_type).toBe("weekly");
  });
});
