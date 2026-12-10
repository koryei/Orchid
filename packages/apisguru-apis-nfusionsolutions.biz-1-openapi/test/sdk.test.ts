import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NfusionClient,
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

const summaryResponse = {
  data: { symbol: "gold", last: 2350.5, baseCurrency: "USD" },
  success: true,
  requestedSymbol: "gold",
};

const intervalResponse = {
  data: { symbol: "gold", intervals: [{ open: 2300, high: 2360, low: 2290, last: 2350.5 }] },
  success: true,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /api/v1/Currencies/history",
      "GET /api/v1/Currencies/history/supported",
      "GET /api/v1/Currencies/rate",
      "GET /api/v1/Currencies/rate/supported",
      "GET /api/v1/Currencies/summary",
      "GET /api/v1/Currencies/summary/supported",
      "GET /api/v1/Metals/benchmark/history",
      "GET /api/v1/Metals/benchmark/summary",
      "GET /api/v1/Metals/benchmark/supported",
      "GET /api/v1/Metals/spot/history",
      "GET /api/v1/Metals/spot/performance",
      "GET /api/v1/Metals/spot/performance/annual",
      "GET /api/v1/Metals/spot/ratio/history",
      "GET /api/v1/Metals/spot/ratio/summary",
      "GET /api/v1/Metals/spot/summary",
      "GET /api/v1/Metals/spot/supported",
      "GET /api/v1/Metals/supported/currency",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(17);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(
      true
    );
  });
});

describe("NfusionClient", () => {
  test("currenciesRate sends pairs and token as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json([{ data: { symbol: "USD/CAD", value: 1.36 }, success: true }])
    );
    const client = new NfusionClient({ fetch, token: "secret-token" });
    const rates = await client.currenciesRate({ pairs: "USD/CAD,USD/EUR" });
    expect(rates[0]?.data?.value).toBe(1.36);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.nfusionsolutions.biz");
    expect(url.pathname).toBe("/api/v1/Currencies/rate");
    expect(url.searchParams.get("pairs")).toBe("USD/CAD,USD/EUR");
    expect(url.searchParams.get("token")).toBe("secret-token");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("currenciesHistory forwards optional date and interval filters", async () => {
    const { fetch, calls } = mockFetch(() => json([intervalResponse]));
    const client = createClient({ fetch });
    const history = await client.currenciesHistory({
      pairs: "USD/CAD",
      start: "2024-01-01",
      end: "2024-02-01",
      interval: "1d",
      format: "json",
    });
    expect(history[0]?.success).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("start")).toBe("2024-01-01");
    expect(url.searchParams.get("end")).toBe("2024-02-01");
    expect(url.searchParams.get("interval")).toBe("1d");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("supported endpoints decode plain string arrays", async () => {
    const { fetch, calls } = mockFetch(() => json(["USD/CAD", "USD/EUR"]));
    const client = new NfusionClient({ fetch });
    const pairs = await client.currenciesSummarySupported();
    const currencies = await client.metalsSupportedCurrency({ format: "xml" });
    expect(pairs).toEqual(["USD/CAD", "USD/EUR"]);
    expect(currencies).toHaveLength(2);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v1/Currencies/summary/supported",
      "/api/v1/Metals/supported/currency",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("format")).toBe("xml");
  });

  test("metals endpoints pass currency, unit of measure and historicalfx", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/history") ? json([intervalResponse]) : json([summaryResponse])
    );
    const client = new NfusionClient({ fetch });
    const summary = await client.metalsSpotSummary({
      metals: "gold,silver",
      currency: "EUR",
      unitofmeasure: "kg",
    });
    expect(summary[0]?.data?.symbol).toBe("gold");
    await client.metalsBenchmarkHistory({
      metals: "gold",
      start: "2024-01-01",
      historicalfx: false,
      unitofmeasure: "toz",
    });
    const summaryUrl = new URL(calls[0]?.url ?? "");
    expect(summaryUrl.pathname).toBe("/api/v1/Metals/spot/summary");
    expect(summaryUrl.searchParams.get("currency")).toBe("EUR");
    expect(summaryUrl.searchParams.get("unitofmeasure")).toBe("kg");
    const historyUrl = new URL(calls[1]?.url ?? "");
    expect(historyUrl.pathname).toBe("/api/v1/Metals/benchmark/history");
    expect(historyUrl.searchParams.get("historicalfx")).toBe("false");
  });

  test("annual performance and ratio endpoints hit their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/annual") ? json([intervalResponse]) : json([summaryResponse])
    );
    const client = new NfusionClient({ fetch });
    await client.metalsSpotPerformanceAnnual({ metals: "gold", years: 5 });
    await client.metalsSpotRatioSummary({ pairs: "gold/silver" });
    await client.metalsSpotPerformance({ metals: "gold" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v1/Metals/spot/performance/annual",
      "/api/v1/Metals/spot/ratio/summary",
      "/api/v1/Metals/spot/performance",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("years")).toBe("5");
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() => new NfusionClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/v1")).toThrow(
      "Unsupported protocol"
    );
    const client = new NfusionClient({ baseUrl: "https://example.test/market/" });
    expect(client.buildUrl("/api/v1/Metals/spot/supported").toString()).toBe(
      "https://example.test/market/api/v1/Metals/spot/supported"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([summaryResponse])
    );
    const client = new NfusionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.metalsSpotSummary({ metals: "gold" })).resolves.toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NfusionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.currenciesRate({ pairs: "USD/CAD" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new NfusionClient({ fetch, maxRetries: 3 });
    await expect(client.currenciesSummary({ pairs: "USD/CAD" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NfusionClient({ fetch, maxRetries: 0 });
    await expect(client.currenciesRate({ pairs: "USD/CAD" })).rejects.toThrow("Malformed JSON response");
  });

  test("returns raw text when the payload is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("<xml>ok</xml>", { status: 200 }));
    const client = new NfusionClient({ fetch, maxRetries: 0 });
    const body = await client.metalsSpotSupported({ format: "xml" });
    expect(body as unknown).toBe("<xml>ok</xml>");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new NfusionClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.metalsSpotSupported({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new NfusionClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.metalsSpotSupported()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("currencies_rate handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ data: { symbol: "USD/CAD", value: 1.36 } }]));
    const tools = createMcpTools(new NfusionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "currencies_rate");
    if (!tool) {
      throw new Error("currencies_rate tool missing");
    }
    const result = await tool.handler({ pairs: "USD/CAD" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"data\":{\"symbol\":\"USD/CAD\",\"value\":1.36}}]");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/Currencies/rate");
  });

  test("metals_spot_summary rejects invalid units and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new NfusionClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("metals_spot_summary", {
      metals: "gold",
      unitofmeasure: "stone",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("metals_spot_summary", { metals: "gold" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("history tools require start and validate the interval field", async () => {
    const { fetch, calls } = mockFetch(() => json([intervalResponse]));
    const server = createMcpServer(new NfusionClient({ fetch }));
    const missingStart = await server.callTool("metals_spot_history", { metals: "gold" });
    expect(missingStart.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("metals_spot_history", {
      metals: "gold",
      start: "2024-01-01",
      interval: "1d",
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("interval")).toBe("1d");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new NfusionClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-nfusionsolutions.biz-1-openapi");
  });
});
