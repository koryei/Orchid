import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CurrencytickClient,
  SDK_ENDPOINTS,
  createClient,
  parseCurrencyList,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createHealthcheckTool,
  createHistoricalExchangeRateTool,
  createListOfSupportedCurrenciesTool,
  createLiveCurrencyExchangeRateTool,
  findTool,
  HistoricalExchangeRateInput,
  LiveCurrencyExchangeRateInput,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover every documented endpoint", () => {
    const expected = [
      "GET /healthcheck",
      "GET /historical",
      "GET /live",
      "GET /supported_currencies",
    ];
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(expected);
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`)).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("live_currency_exchange_rate")?.path).toBe("/live");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("CurrencytickClient", () => {
  test("healthcheck calls GET /healthcheck", async () => {
    const mock = makeFetch([jsonResponse({ status: "up" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.healthcheck();

    expect(result.status).toBe("up");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://api.currencytick.com/healthcheck");
  });

  test("historicalExchangeRate sends apikey, base, target and date", async () => {
    const mock = makeFetch([
      jsonResponse({ amount: "1", date: "2023-04-18", from: "USD", rate: 0.911463076, to: "EUR" }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.historicalExchangeRate({
      apikey: "secret-key",
      base: "USD",
      target: "EUR",
      date: "2023-04-18",
    });

    expect(result.rate).toBe(0.911463076);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/historical");
    expect(url.searchParams.get("apikey")).toBe("secret-key");
    expect(url.searchParams.get("base")).toBe("USD");
    expect(url.searchParams.get("target")).toBe("EUR");
    expect(url.searchParams.get("date")).toBe("2023-04-18");
  });

  test("liveCurrencyExchangeRate includes an optional amount", async () => {
    const mock = makeFetch([
      jsonResponse({ amount: "10", date: "2023-04-18", from: "USD", rate: 0.91, to: "EUR" }),
    ]);
    const client = new CurrencytickClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.liveCurrencyExchangeRate({
      apikey: "k",
      base: "USD",
      target: "EUR",
      amount: 10,
    });

    expect(result.amount).toBe("10");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/live");
    expect(url.searchParams.get("amount")).toBe("10");
  });

  test("listOfSupportedCurrencies parses the text/plain payload", async () => {
    const mock = makeFetch([textResponse('{ "list" : ["USD", "EUR", "GBP"]}')]);
    const client = createClient({ fetch: mock.fetch });
    const currencies = await client.listOfSupportedCurrencies({ apikey: "k" });

    expect(currencies).toEqual(["USD", "EUR", "GBP"]);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("apikey")).toBe("k");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ status: "up" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.healthcheck();

    expect(result.status).toBe("up");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ status: "up" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.healthcheck();

    expect(result.status).toBe("up");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.healthcheck()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([textResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.healthcheck()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.liveCurrencyExchangeRate({ apikey: "", base: "USD", target: "EUR" })
    ).rejects.toThrow("apikey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({ status: "up" })]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.healthcheck()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("parseCurrencyList handles arrays and bare text", () => {
    expect(parseCurrencyList('["USD","EUR"]')).toEqual(["USD", "EUR"]);
    expect(parseCurrencyList("USD, EUR")).toEqual(["USD", "EUR"]);
    expect(parseCurrencyList("")).toEqual([]);
  });
});

describe("MCP tool handlers", () => {
  test("healthcheck handler calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ status: "up" })]);
    const tool = createHealthcheckTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe("up");
    expect(mock.calls.length).toBe(1);
  });

  test("historical_exchange_rate handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ rate: 0.91, from: "USD", to: "EUR" })]);
    const tool = createHistoricalExchangeRateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      apikey: "k",
      base: "USD",
      target: "EUR",
      date: "2023-04-18",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.rate).toBe(0.91);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/historical");
  });

  test("live_currency_exchange_rate handler forwards the amount", async () => {
    const mock = makeFetch([jsonResponse({ amount: "5", rate: 0.9 })]);
    const tool = createLiveCurrencyExchangeRateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apikey: "k", base: "USD", target: "EUR", amount: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.amount).toBe("5");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("amount")).toBe("5");
  });

  test("list_of_supported_currencies handler returns parsed currencies", async () => {
    const mock = makeFetch([textResponse('{ "list" : ["USD", "EUR"]}')]);
    const tool = createListOfSupportedCurrenciesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apikey: "k" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toEqual(["USD", "EUR"]);
  });

  test("schemas reject empty keys, unknown properties and non-positive amounts", () => {
    expect(HistoricalExchangeRateInput.safeParse({ apikey: "", base: "USD", target: "EUR", date: "d" }).success).toBe(false);
    expect(
      HistoricalExchangeRateInput.safeParse({ apikey: "k", base: "USD", target: "EUR", date: "d", extra: 1 }).success
    ).toBe(false);
    expect(LiveCurrencyExchangeRateInput.safeParse({ apikey: "k", base: "USD", target: "EUR", amount: -2 }).success).toBe(false);
  });
});
