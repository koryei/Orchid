import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /accounts",
      "POST /accounts/{account}/order_impact",
      "GET /accounts/{account}/orders",
      "POST /accounts/{account}/orders",
      "DELETE /accounts/{account}/orders/{CustomerOrderId}",
      "GET /accounts/{account}/orders/{CustomerOrderId}",
      "PUT /accounts/{account}/orders/{CustomerOrderId}",
      "GET /accounts/{account}/positions",
      "GET /accounts/{account}/summary",
      "GET /accounts/{account}/trades",
      "GET /marketdata/exchange_components",
      "GET /marketdata/snapshot",
      "POST /oauth/access_token",
      "POST /oauth/live_session_token",
      "POST /oauth/request_token",
      "GET /secdef",
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getAccounts sends the required account query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ accounts: ["DU1234567", "DU7654321"] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getAccounts("DU1234567");
    expect(result).toEqual({ accounts: ["DU1234567", "DU7654321"] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.interactivebrokers.com");
    expect(url.pathname).toBe("/tradingapi/v1/accounts");
    expect(url.searchParams.get("account")).toBe("DU1234567");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOrder interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ CustomerOrderId: 42, Status: "1" }]));
    const client = createClient({ fetch });
    const orders = await client.getOrder("DU1234567", "ORD-1 2");
    expect(orders).toEqual([{ CustomerOrderId: 42, Status: "1" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tradingapi/v1/accounts/DU1234567/orders/ORD-1%202");
  });

  test("placeOrder posts a JSON body with the content type header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ CustomerOrderId: 7, Status: "A" }]));
    const client = new OrchidClient({ fetch });
    const body = { ContractId: 265598, Quantity: 10, Side: 1 as const, "Order Type": 2 as const, Price: 150.5 };
    const result = await client.placeOrder("DU1234567", body);
    expect(result).toEqual([{ CustomerOrderId: 7, Status: "A" }]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("getTrades sends an optional since value as the request body", async () => {
    const { fetch, calls } = mockFetch(() => json([{ ExecId: "abc", TradePrice: 10 }]));
    const client = new OrchidClient({ fetch });
    await client.getTrades("DU1234567", "2024-05-01");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tradingapi/v1/accounts/DU1234567/trades");
    expect(calls[0]?.body).toBe(JSON.stringify("2024-05-01"));
  });

  test("getMarketSnapshot forwards selector objects as a JSON array", async () => {
    const { fetch, calls } = mockFetch(() => json([{ Conid: "265598", Complete: true }]));
    const client = new OrchidClient({ fetch });
    const contracts = [{ conid: 265598 }, { type: "STK", symbol: "AAPL", exchange: "ISLAND", currency: "USD" }];
    const snapshots = await client.getMarketSnapshot(contracts);
    expect(snapshots).toEqual([{ Conid: "265598", Complete: true }]);
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual(contracts);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ accounts: ["DU1"] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccounts("DU1")).resolves.toEqual({ accounts: ["DU1"] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getExchangeComponents().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPositions("DU1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSecurityDefinition({ conid: 1 })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path segments and cross-origin base URLs", async () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    await expect(client.getOrder("DU1", "../summary")).rejects.toThrow("Unsafe path segment");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/accounts")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAccounts("DU1", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_accounts handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ accounts: ["DU1"] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_accounts");
    if (!tool) {
      throw new Error("get_accounts tool missing");
    }
    const result = await tool.handler({ account: "DU1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"accounts":["DU1"]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("account")).toBe("DU1");
  });

  test("place_order validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad order" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("place_order", { account: "DU1", body: { Bogus: 1 } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("place_order", { account: "DU1", body: { Quantity: 1 } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("modify_order and cancel_order target the customer order path", async () => {
    const { fetch, calls } = mockFetch(() => json([{ CustomerOrderId: "9" }]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("modify_order", {
      account: "DU1",
      CustomerOrderId: "9",
      body: { CustomerOrderId: "10", Quantity: 2 },
    });
    await server.callTool("cancel_order", { account: "DU1", CustomerOrderId: "9" });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/tradingapi/v1/accounts/DU1/orders/9");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/tradingapi/v1/accounts/DU1/orders/9");
  });

  test("oauth tools post their parameter bodies and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ oauth_token: "tok" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("request_token", {
      body: { oauth_consumer_key: "abc", oauth_callback: "oob" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/tradingapi/v1/oauth/request_token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ oauth_consumer_key: "abc", oauth_callback: "oob" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
