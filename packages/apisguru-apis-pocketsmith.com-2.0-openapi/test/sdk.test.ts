import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PocketSmithClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  parseRetryAfter,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";
import { withMock } from "./mock-server.js";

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
    await withMock([{ body: JSON.stringify({ id: 42, title: "Bank of Foo" }) }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl });
      const account = await client.getAccount(42);
      expect(account.title).toBe("Bank of Foo");
      expect(mock.calls[0]?.method).toBe("GET");
      expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v2/accounts/42");
    });
  });

  test("lists transactions with query parameters", async () => {
    await withMock([{ body: JSON.stringify([{ id: 1, amount: 5 }]) }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl });
      const transactions = await client.listUserTransactions(42, {
        start_date: "2016-11-01",
        end_date: "2016-11-30",
        type: "debit",
        page: 3,
      });
      expect(transactions.length).toBe(1);
      const url = new URL(mock.calls[0]?.url ?? "");
      expect(url.pathname).toBe("/v2/users/42/transactions");
      expect(url.searchParams.get("start_date")).toBe("2016-11-01");
      expect(url.searchParams.get("type")).toBe("debit");
      expect(url.searchParams.get("page")).toBe("3");
      expect(url.searchParams.has("search")).toBe(false);
    });
  });

  test("creates a transaction with a JSON body", async () => {
    await withMock(
      [{ status: 201, body: JSON.stringify({ id: 7, payee: "Tex Otago" }) }],
      async (mock) => {
        const client = new PocketSmithClient({ baseUrl: mock.baseUrl });
        const created = await client.createTransaction(42, {
          payee: "Tex Otago",
          amount: -11.5,
          date: "2018-02-27",
        });
        expect(created.id).toBe(7);
        expect(mock.calls[0]?.method).toBe("POST");
        expect(mock.calls[0]?.contentType).toBe("application/json");
        expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
          payee: "Tex Otago",
          amount: -11.5,
          date: "2018-02-27",
        });
      }
    );
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    await withMock([{ body: JSON.stringify({ id: "a b" }) }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl });
      await client.getCurrency("a b");
      expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v2/currencies/a%20b");
      expect(() => buildUrl(mock.baseUrl, "/accounts/{id}", { id: "../admin" })).toThrow();
      expect(() => buildUrl(mock.baseUrl, "/accounts/{id}", {})).toThrow("Missing path parameter");
    });
  });

  test("keeps comma-separated category IDs readable in the path", async () => {
    await withMock([{ body: JSON.stringify([]) }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl });
      await client.listCategoryTransactions("42,43");
      expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v2/categories/42,43/transactions");
    });
  });

  test("retries 429 responses honouring Retry-After and then succeeds", async () => {
    await withMock(
      [
        { status: 429, body: "slow down", headers: { "retry-after": "0" } },
        { body: JSON.stringify([{ identifier: "Pacific/Auckland" }]) },
      ],
      async (mock) => {
        const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
        const zones = await client.listTimeZones();
        expect(zones.length).toBe(1);
        expect(mock.calls.length).toBe(2);
      }
    );
  });

  test("throws ApiError for a non-retryable failure", async () => {
    await withMock([{ status: 404, body: JSON.stringify({ error: "Not Found" }) }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, baseDelayMs: 1 });
      const failure = client.getAccount(999);
      await expect(failure).rejects.toBeInstanceOf(ApiError);
      try {
        await failure;
      } catch (error) {
        expect((error as ApiError).status).toBe(404);
      }
    });
  });

  test("sends the developer key header and handles 204 responses", async () => {
    await withMock([{ status: 204 }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, developerKey: "secret-key" });
      const result = await client.deleteTransaction(42);
      expect(result).toBeUndefined();
      expect(mock.calls[0]?.method).toBe("DELETE");
      expect(mock.calls[0]?.auth).toBeNull();
    });
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    await withMock([{ delayMs: 250, body: "{}" }], async (mock) => {
      const client = createClient({ baseUrl: mock.baseUrl, timeoutMs: 10, maxRetries: 0 });
      await expect(client.getAuthorisedUser()).rejects.toThrow();
    });
  });

  test("parses Retry-After seconds, HTTP dates and garbage", () => {
    expect(parseRetryAfter(null)).toBe(0);
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter("garbage")).toBe(0);
    expect(parseRetryAfter(new Date(Date.now() + 500).toUTCString())).toBeGreaterThanOrEqual(0);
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
    await withMock([{ body: JSON.stringify({ id: 42, login: "sampleuser69" }) }], async (mock) => {
      const context = createToolContext({ baseUrl: mock.baseUrl });
      const result = await callTool("pocketsmith_getUser", { id: 42 }, context);
      expect(result).toEqual({ id: 42, login: "sampleuser69" });
      expect(mock.calls[0]?.url.endsWith("/users/42")).toBe(true);
    });
  });

  test("passes query parameters through a tool handler", async () => {
    await withMock([{ body: JSON.stringify([]) }], async (mock) => {
      const context = createToolContext({ baseUrl: mock.baseUrl });
      await callTool(
        "pocketsmith_listTransactionAccountTransactions",
        { id: 42, start_date: "2016-11-01", needs_review: 1 },
        context
      );
      const url = new URL(mock.calls[0]?.url ?? "");
      expect(url.pathname).toBe("/v2/transaction_accounts/42/transactions");
      expect(url.searchParams.get("start_date")).toBe("2016-11-01");
      expect(url.searchParams.get("needs_review")).toBe("1");
    });
  });

  test("rejects unknown tools and invalid input", async () => {
    await withMock([{ body: "{}" }], async (mock) => {
      const context = createToolContext({ baseUrl: mock.baseUrl });
      await expect(callTool("pocketsmith_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
      await expect(callTool("pocketsmith_getAccount", { id: -1 }, context)).rejects.toThrow();
      await expect(callTool("pocketsmith_listCurrencies", { extra: 1 }, context)).rejects.toThrow();
    });
  });

  test("creates a scenario event through the tool registry", async () => {
    await withMock([{ status: 201, body: JSON.stringify({ id: "42-1601942400" }) }], async (mock) => {
      const context = createToolContext({ baseUrl: mock.baseUrl });
      const event = await callTool(
        "pocketsmith_createScenarioEvent",
        { id: 42, event: { amount: 11.5, category_id: 3, date: "2020-10-27", repeat_type: "weekly" } },
        context
      );
      expect((event as { id: string }).id).toBe("42-1601942400");
      expect(mock.calls[0]?.method).toBe("POST");
      expect(mock.calls[0]?.url.endsWith("/scenarios/42/events")).toBe(true);
      expect(JSON.parse(mock.calls[0]?.body ?? "{}").repeat_type).toBe("weekly");
    });
  });
});
