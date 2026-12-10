import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FeedConnection,
  type FetchLike,
  type Statement,
} from "../src/client";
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

const CONNECTION_ID = "c0eb97b5-4f97-465a-8268-276513c14396";
const STATEMENT_ID = "9817e4b8-82b3-4526-91f7-040bd278053f";

const CONNECTION: FeedConnection = {
  accountId: "aefbf6be-4285-4ca5-bf39-0f486c8515c7",
  accountName: "SDK Bank 95921",
  accountNumber: "123496842",
  accountToken: "foobar31306",
  accountType: "BANK",
  country: "GB",
  currency: "GBP",
  id: CONNECTION_ID,
};

const STATEMENT: Statement = {
  endBalance: { amount: 150, creditDebitIndicator: "CREDIT" },
  endDate: "2019-08-15",
  feedConnectionId: "6a4b9ff5-3a5f-4321-936b-4796163550f6",
  id: STATEMENT_ID,
  startBalance: { amount: 100, creditDebitIndicator: "CREDIT" },
  startDate: "2019-08-01",
  statementLineCount: 1,
  status: "DELIVERED",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /FeedConnections",
      "POST /FeedConnections",
      "POST /FeedConnections/DeleteRequests",
      "GET /FeedConnections/{id}",
      "GET /Statements",
      "POST /Statements",
      "GET /Statements/{statementID}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getFeedConnections forwards pagination and tenant header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ items: [CONNECTION], pagination: { itemCount: 1, page: 1, pageCount: 1, pageSize: 10 } })
    );
    const client = new OrchidClient({ fetch, tenantId: "tenant-1" });
    const result = await client.getFeedConnections({ page: 1, pageSize: 10 });
    expect(result.items).toEqual([CONNECTION]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bankfeeds.xro/1.0/FeedConnections");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Xero-Tenant-Id")).toBe("tenant-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createFeedConnections posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ id: CONNECTION_ID, status: "PENDING" }] }, 201));
    const client = createClient({ fetch, tenantId: "tenant-2", accessToken: "token-abc" });
    const created = await client.createFeedConnections({ items: [{ accountName: CONNECTION.accountName }] });
    expect(created.items?.[0]?.status).toBe("PENDING");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ items: [{ accountName: CONNECTION.accountName }] });
  });

  test("deleteFeedConnections targets the DeleteRequests path", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ id: CONNECTION_ID, status: "PENDING" }] }, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteFeedConnections({ items: [{ id: CONNECTION_ID }] });
    expect(result.items).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/bankfeeds.xro/1.0/FeedConnections/DeleteRequests");
  });

  test("getFeedConnection substitutes the id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch });
    const connection = await client.getFeedConnection(CONNECTION_ID);
    expect(connection.accountName).toBe(CONNECTION.accountName);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/bankfeeds.xro/1.0/FeedConnections/${CONNECTION_ID}`);
  });

  test("getStatements sends Xero-Application-Id and Xero-User-Id headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [STATEMENT], pagination: { itemCount: 1 } }));
    const client = new OrchidClient({ fetch });
    const statements = await client.getStatements({ page: 2, pageSize: 50, applicationId: "app-1", userId: "user-1" });
    expect(statements.items).toEqual([STATEMENT]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bankfeeds.xro/1.0/Statements");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("pageSize")).toBe("50");
    expect(calls[0]?.headers.get("Xero-Application-Id")).toBe("app-1");
    expect(calls[0]?.headers.get("Xero-User-Id")).toBe("user-1");
  });

  test("createStatements posts statements and decodes 202", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [{ id: STATEMENT_ID, status: "PENDING" }] }, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.createStatements({ items: [STATEMENT] });
    expect(result.items?.[0]?.status).toBe("PENDING");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}").items).toHaveLength(1);
  });

  test("getStatement uses both path and query identifiers", async () => {
    const { fetch, calls } = mockFetch(() => json(STATEMENT));
    const client = new OrchidClient({ fetch });
    const statement = await client.getStatement({ statementID: STATEMENT_ID, statementId: STATEMENT_ID });
    expect(statement.status).toBe("DELIVERED");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/bankfeeds.xro/1.0/Statements/${STATEMENT_ID}`);
    expect(url.searchParams.get("statementId")).toBe(STATEMENT_ID);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFeedConnections()).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getFeedConnections().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "bad tenant" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getStatements()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getFeedConnections()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getFeedConnections({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/FeedConnections")).toThrow("Unsupported protocol");
    const safeClient = new OrchidClient();
    expect(() => safeClient.buildUrl("/FeedConnections/{id}", { id: "../escape" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /FeedConnections",
      "POST /FeedConnections",
      "POST /FeedConnections/DeleteRequests",
      "GET /FeedConnections/{id}",
      "GET /Statements",
      "POST /Statements",
      "GET /Statements/{statementID}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_feed_connections handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ items: [CONNECTION] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_feed_connections");
    if (!tool) {
      throw new Error("get_feed_connections tool missing");
    }
    const result = await tool.handler({ page: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").items).toHaveLength(1);
  });

  test("create_statements handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "duplicate" }, 409));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_statements", { items: "nope" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_statements", { items: [STATEMENT] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("409:")).toBe(true);
  });

  test("get_statement handler requires both identifiers", async () => {
    const { fetch } = mockFetch(() => json(STATEMENT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_statement", { statementID: STATEMENT_ID });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_statement", {
      statementID: STATEMENT_ID,
      statementId: STATEMENT_ID,
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").status).toBe("DELIVERED");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
