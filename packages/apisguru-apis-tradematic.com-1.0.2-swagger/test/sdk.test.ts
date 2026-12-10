import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, TradematicClient, createClient, type FetchLike } from "../src/client";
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
  test("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(67);
    expect(keys).toContain("POST /cloud/strategies/start");
    expect(keys).toContain("DELETE /cloud/accounts/{accountid}/orders/{orderid}");
    expect(keys).toContain("GET /taskmanager/tasks/{taskid}/equitypctsm");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("TradematicClient", () => {
  test("sends the X-API-Key header and hits the documented base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok" }));
    const client = new TradematicClient({ fetch, apiKey: "secret-key" });
    const result = await client.ping();
    expect(result).toEqual({ status: "ok" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.tradematic.com/ping");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-API-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("substitutes path parameters and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ o: 1, h: 2, l: 0.5, c: 1.5, v: 10, t: 1, n: 1 }));
    const client = createClient({ fetch });
    await client.getSymbolHistoricalData({ symbolid: 42 }, { tf: 60, from: 100, to: 200 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/marketdata/symbols/42/histdata");
    expect(url.searchParams.get("tf")).toBe("60");
    expect(url.searchParams.get("from")).toBe("100");
    expect(url.searchParams.get("to")).toBe("200");
  });

  test("encodes path parameters to block traversal and CRLF injection", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TradematicClient({ fetch });
    await client.getNews({ newsid: "../../admin\r\nX-Injected: 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/news/news/..%2F..%2Fadmin%0D%0AX-Injected%3A%201");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });

  test("serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ strategyid: 7 }));
    const client = new TradematicClient({ fetch });
    const body = { strategy: { name: "momentum", symbols: "EURUSD" } };
    await client.createAutofollowStrategy(body);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.tradematic.com/autofollow/strategies");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("callEndpoint drives arbitrary operations including DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({ commandid: 9 }));
    const client = new TradematicClient({ fetch });
    const result = await client.callEndpoint("delete", "/cloud/accounts/{accountid}/orders/{orderid}", {
      path: { accountid: 1, orderid: 2 },
    });
    expect(result).toEqual({ commandid: 9 });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.tradematic.com/cloud/accounts/1/orders/2");
  });

  test("rejects a missing path parameter before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TradematicClient({ fetch });
    expect(() => client.resolvePath("/builder/rules/{ruleid}", {})).toThrow("Missing path parameter: ruleid");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ marketid: 1 }])
    );
    const client = new TradematicClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listMarkets()).resolves.toEqual([{ marketid: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new TradematicClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAccounts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new TradematicClient({ fetch, maxRetries: 3 });
    await expect(client.listUsers()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TradematicClient({ fetch, maxRetries: 0 });
    await expect(client.getTime()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new TradematicClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSessions({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header values", async () => {
    const client = new TradematicClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/ping")).toThrow("Unsupported protocol");
    const { fetch, calls } = mockFetch(() => json({}));
    const tainted = new TradematicClient({ fetch, maxRetries: 0, headers: { "X-Bad": "a\r\nb" } });
    await expect(tainted.ping()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path-parameter tools require the parameter", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_connection");
    if (!tool) {
      throw new Error("get_connection tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { connectionid: 3 } }).success).toBe(true);
  });

  test("query-parameter tools validate integer queries", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "list_symbols");
    if (!tool) {
      throw new Error("list_symbols tool missing");
    }
    expect(tool.inputSchema.safeParse({ query: { marketid: 1 } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { marketid: 1, filter: 2 } }).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json([{ newsid: 1, title: "hi" }]));
    const tools = createMcpTools(new TradematicClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_news");
    if (!tool) {
      throw new Error("list_news tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"newsid":1,"title":"hi"}]');
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/news/news");
  });

  test("handler forwards path, query and body arguments", async () => {
    const { fetch, calls } = mockFetch(() => json({ signalid: "s-1" }));
    const server = createMcpServer(new TradematicClient({ fetch }));
    const result = await server.callTool("create_autofollow_strategy_signal", {
      path: { strategyid: 5 },
      body: { signal: { symbol: "EURUSD", type: "buy" } },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/autofollow/strategies/5/signals");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ signal: { symbol: "EURUSD", type: "buy" } });
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new TradematicClient({ fetch }));
    const invalid = await server.callTool("get_user", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_user", { path: { userid: 1 } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new TradematicClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
