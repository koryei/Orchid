import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

async function settle(run: () => Promise<unknown>): Promise<unknown> {
  try {
    return await run();
  } catch (error) {
    return error;
  }
}

describe("SDK endpoint manifest", () => {
  test("covers all 31 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /budgets");
    expect(keys).toContain("POST /budgets/{budget_id}/transactions");
    expect(keys).toContain("PATCH /budgets/{budget_id}/months/{month}/categories/{category_id}");
    expect(keys).toContain("DELETE /budgets/{budget_id}/transactions/{transaction_id}");
    expect(keys).toContain("PUT /budgets/{budget_id}/transactions/{transaction_id}");
    expect(keys).toContain("GET /user");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getUser hits /user with the bearer token and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { user: { id: "user-1" } } }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const response = await client.getUser();
    expect(response.data.user.id).toBe("user-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.ynab.com/v1/user");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBudgets forwards include_accounts as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { budgets: [{ id: "b1", name: "Main" }] } }));
    const client = createClient({ fetch });
    const response = await client.getBudgets({ include_accounts: true });
    expect(response.data.budgets).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/budgets");
    expect(url.searchParams.get("include_accounts")).toBe("true");
  });

  test("getTransactionsByAccount fills path params and query filters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ data: { transactions: [{ id: "t1" }], server_knowledge: 7 } })
    );
    const client = new OrchidClient({ fetch });
    const response = await client.getTransactionsByAccount({
      budget_id: "last-used",
      account_id: "acct 1",
      since_date: "2016-12-30",
      type: "uncategorized",
      last_knowledge_of_server: 5,
    });
    expect(response.data.server_knowledge).toBe(7);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/budgets/last-used/accounts/acct%201/transactions");
    expect(url.searchParams.get("since_date")).toBe("2016-12-30");
    expect(url.searchParams.get("type")).toBe("uncategorized");
    expect(url.searchParams.get("last_knowledge_of_server")).toBe("5");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: {} }));
    const client = new OrchidClient({ fetch });
    const error = await settle(() =>
      client.getAccountById({ budget_id: "b1", account_id: undefined as unknown as string })
    );
    expect(error instanceof Error ? error.message : String(error)).toContain(
      "Missing path parameter: account_id"
    );
    expect(calls).toHaveLength(0);
  });

  test("createTransaction serialises the wrapper body as JSON", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ data: { transaction_ids: ["t1"], server_knowledge: 2 } }, 201)
    );
    const client = new OrchidClient({ fetch });
    const response = await client.createTransaction({
      budget_id: "b1",
      transaction: { account_id: "a1", date: "2016-12-01", amount: -1000, memo: "coffee" },
    });
    expect(response.data.transaction_ids).toEqual(["t1"]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const body = JSON.parse(calls[0]?.body ?? "{}") as { transaction?: { memo?: string } };
    expect(body.transaction?.memo).toBe("coffee");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { id: "429", name: "too_many", detail: "slow down" } }, 429, { "Retry-After": "0" })
        : json({ data: { user: { id: "u1" } } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.getUser();
    expect(response.data.user.id).toBe("u1");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const failure = { error: { id: "503", name: "down", detail: "nope" } };
    const { fetch, calls } = mockFetch(() => json(failure, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await settle(() => client.getUser());
    expect(error instanceof ApiError).toBe(true);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(503);
    expect(apiError.body).toEqual(failure);
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { id: "401", name: "unauthorized", detail: "bad token" } }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUser()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUser()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUser({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("keeps every request on the configured origin and rejects bad protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/user")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://api.ynab.com/v1" });
    const url = safe.buildUrl("//evil.test/user");
    expect(url.origin).toBe("https://api.ynab.com");
    expect(url.hostname).toBe("api.ynab.com");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(31);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /budgets/{budget_id}/settings");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("get_user handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ data: { user: { id: "u1" } } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_user");
    if (!tool) {
      throw new Error("get_user tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"data":{"user":{"id":"u1"}}}');
  });

  test("get_budget handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { id: "404", name: "not_found", detail: "missing" } }, 404)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_budget", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_budget", { budget_id: "b1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_transaction rejects a transaction without required fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { transaction_ids: [], server_knowledge: 1 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_transaction", {
      budget_id: "b1",
      transaction: { memo: "no account" },
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
