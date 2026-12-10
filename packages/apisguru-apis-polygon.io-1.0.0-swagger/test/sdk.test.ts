import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/companies",
      "GET /v1/currencies",
      "GET /v1/historic/agg/{size}/{symbol}/{date}",
      "GET /v1/historic/forex/{from}/{to}/{date}",
      "GET /v1/historic/quotes/{symbol}/{date}",
      "GET /v1/historic/trades/{symbol}/{date}",
      "GET /v1/last/currencies/{from}/{to}",
      "GET /v1/last/stocks/{symbol}",
      "GET /v1/last_quote/currencies/{from}/{to}",
      "GET /v1/last_quote/stocks/{symbol}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCompanies forwards sort/perpage/page and the API key", async () => {
    const companies = [{ symbol: "AAPL", name: "Apple Inc." }];
    const { fetch, calls } = mockFetch(() => json(companies));
    const client = new OrchidClient({ fetch, apiKey: "k-1" });
    const result = await client.getCompanies({ sort: "-marketcap", perpage: 25, page: 2 });
    expect(result).toEqual(companies as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.polygon.io");
    expect(url.pathname).toBe("/v1/companies");
    expect(url.searchParams.get("sort")).toBe("-marketcap");
    expect(url.searchParams.get("perpage")).toBe("25");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("apiKey")).toBe("k-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCurrencies decodes a JSON string array", async () => {
    const { fetch, calls } = mockFetch(() => json(["USD", "EUR"]));
    const client = createClient({ fetch });
    await expect(client.getCurrencies()).resolves.toEqual(["USD", "EUR"] as never);
    expect(calls[0]?.url).toBe("https://api.polygon.io/v1/currencies");
  });

  test("getHistoricAggregates interpolates path params and pagination", async () => {
    const payload = { day: "2017-06-22", status: "OK", symbol: "AAPL", ticks: [{ c: 10 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getHistoricAggregates({
      size: "minute",
      symbol: "AAPL",
      date: "2017-06-22",
      offset: 5,
      limit: 500,
    });
    expect(result.symbol).toBe("AAPL");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/historic/agg/minute/AAPL/2017-06-22");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(url.searchParams.get("limit")).toBe("500");
  });

  test("getHistoricForexTicks encodes path segments safely", async () => {
    const { fetch, calls } = mockFetch(() => json({ ticks: [] }));
    const client = new OrchidClient({ fetch });
    await client.getHistoricForexTicks({ from: "USD", to: "JPY", date: "2017-06-22" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/historic/forex/USD/JPY/2017-06-22");
    expect(url.searchParams.has("offset")).toBe(false);
    expect(url.searchParams.has("limit")).toBe(false);
  });

  test("getHistoricQuotes and getHistoricTrades hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ ticks: [] }));
    const client = new OrchidClient({ fetch });
    await client.getHistoricQuotes({ symbol: "MSFT", date: "2018-01-02", limit: 10 });
    await client.getHistoricTrades({ symbol: "MSFT", date: "2018-01-02" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/historic/quotes/MSFT/2018-01-02");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("10");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/historic/trades/MSFT/2018-01-02");
  });

  test("last trade and quote endpoints for stocks and currency pairs", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK", last: {} }));
    const client = new OrchidClient({ fetch });
    await client.getLastForexTrade({ from: "USD", to: "JPY" });
    await client.getLastTrade({ symbol: "AAPL" });
    await client.getLastForexQuote({ from: "USD", to: "JPY" });
    await client.getLastQuote({ symbol: "AAPL" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/last/currencies/USD/JPY",
      "/v1/last/stocks/AAPL",
      "/v1/last_quote/currencies/USD/JPY",
      "/v1/last_quote/stocks/AAPL",
    ]);
  });

  test("rejects a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getLastQuote({ symbol: "" })).rejects.toThrow("Missing path parameter");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["USD"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCurrencies()).resolves.toEqual(["USD"] as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCurrencies().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" } as never);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCompanies()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCurrencies()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCurrencies({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/currencies")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json([]));
    const injectable = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(injectable.getCurrencies()).rejects.toThrow("Invalid CRLF sequence");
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

  test("get_currencies handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(["USD", "EUR"]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_currencies");
    if (!tool) {
      throw new Error("get_currencies tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"USD\",\"EUR\"]");
  });

  test("historic aggregate handler validates enum input and calls the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK", ticks: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_historic_aggregates", {
      size: "hour",
      symbol: "AAPL",
      date: "2017-06-22",
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_historic_aggregates", {
      size: "second",
      symbol: "AAPL",
      date: "2017-06-22",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/historic/agg/second/AAPL/2017-06-22");
  });

  test("pair and stock handlers route to the correct paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK", last: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("get_last_forex_trade", { from: "USD", to: "JPY" });
    await server.callTool("get_last_trade", { symbol: "AAPL" });
    await server.callTool("get_last_forex_quote", { from: "USD", to: "JPY" });
    await server.callTool("get_last_quote", { symbol: "AAPL" });
    await server.callTool("get_historic_forex_ticks", { from: "USD", to: "JPY", date: "2017-06-22" });
    await server.callTool("get_historic_quotes", { symbol: "AAPL", date: "2017-06-22" });
    await server.callTool("get_historic_trades", { symbol: "AAPL", date: "2017-06-22" });
    await server.callTool("get_companies", { perpage: 5 });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/last/currencies/USD/JPY",
      "/v1/last/stocks/AAPL",
      "/v1/last_quote/currencies/USD/JPY",
      "/v1/last_quote/stocks/AAPL",
      "/v1/historic/forex/USD/JPY/2017-06-22",
      "/v1/historic/quotes/AAPL/2017-06-22",
      "/v1/historic/trades/AAPL/2017-06-22",
      "/v1/companies",
    ]);
    expect(new URL(calls[7]?.url ?? "").searchParams.get("perpage")).toBe("5");
  });

  test("HTTP failures surface as tool errors and unknown tools are rejected", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_currencies", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
