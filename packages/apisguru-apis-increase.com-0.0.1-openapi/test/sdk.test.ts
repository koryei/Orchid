import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IncreaseClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";
import { ROWS, TABLE } from "../src/endpoints/index.js";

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

const BASE = "https://sandbox.increase.test";

describe("SDK endpoint manifest", () => {
  test("declares every operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(131);
    expect(TABLE.length).toBe(ROWS.length);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("covers every HTTP method used by the API", () => {
    const methods = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.method));
    expect([...methods].sort()).toEqual(["GET", "PATCH", "POST"]);
  });
});

describe("IncreaseClient", () => {
  test("lists accounts with query parameters and unwraps the page", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ data: [{ id: "account_1" }, { id: "account_2" }], next_cursor: "c2" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const page = await client.getAccounts({ limit: 2, status: "open" });
    expect(page.data.length).toBe(2);
    expect(page.next_cursor).toBe("c2");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/accounts");
    expect(url.searchParams.get("limit")).toBe("2");
    expect(url.searchParams.get("status")).toBe("open");
  });

  test("joins array query parameters with commas", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: [], next_cursor: null }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.request("GET", "/card_disputes", undefined, {
      query: { "status.in": ["accepted", "rejected"], limit: 10 },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("status.in")).toBe("accepted,rejected");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  test("creates an account transfer with a JSON body", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ id: "account_transfer_1", amount: 100, status: "pending_approval" }) },
    ]);
    const client = new IncreaseClient({ baseUrl: BASE, fetch });
    const transfer = await client.postAccountTransfers({ amount: 100, account_id: "account_1" });
    expect(transfer.id).toBe("account_transfer_1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ amount: 100, account_id: "account_1" });
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "a b" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.getAccountsAccountId("a b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/accounts/a%20b");
    expect(() => buildUrl(BASE, "/accounts/{account_id}", { account_id: "../admin" })).toThrow();
    expect(() => buildUrl(BASE, "/accounts/{account_id}", { account_id: "" })).toThrow();
  });

  test("retries 429 responses honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ id: "transaction_1", amount: 5 }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const transaction = await client.getTransactionsTransactionId("transaction_1");
    expect(transaction.id).toBe("transaction_1");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ code: "not_found", title: "Not found" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.getCardsCardId("missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
      expect((error as ApiError).code).toBe("not_found");
    }
  });

  test("sends bearer authorization and rejects CRLF injection", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "group_1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, apiKey: "secret-token" });
    await client.getGroupsCurrent();
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret-token");
    expect(() => createClient({ apiKey: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getGroupsCurrent()).rejects.toThrow();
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
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "account_1", name: "Ops" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("increase_getAccountsAccountId", { account_id: "account_1" }, context);
    expect(result).toEqual({ id: "account_1", name: "Ops" });
    expect(calls[0]?.url.endsWith("/accounts/account_1")).toBe(true);
  });

  test("passes query parameters through a list tool", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ data: [], next_cursor: null }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    await callTool("increase_getWireTransfers", { query: { limit: 5, account_id: "account_1" } }, context);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/wire_transfers");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("account_id")).toBe("account_1");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("increase_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("increase_getAccountsAccountId", { account_id: "" }, context)).rejects.toThrow();
    await expect(callTool("increase_getGroupsCurrent", { extra: 1 }, context)).rejects.toThrow();
  });

  test("lists tool metadata for MCP discovery", () => {
    const tools = listTools();
    expect(tools.length).toBe(MCP_TOOLS.length);
    expect(tools.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
