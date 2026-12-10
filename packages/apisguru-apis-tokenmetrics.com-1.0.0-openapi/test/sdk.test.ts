import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TokenMetricsClient,
  buildRequestUrl,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  PriceInput,
  TokensInput,
  createCorrelationTool,
  createTokensTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const CORRELATION_SAMPLE = [
  { token_id: 3375, token_name: "Bitcoin", correlation: 1 },
  { token_id: 3306, token_name: "Ethereum", correlation: 0.87 },
];

const TOKENS_SAMPLE = [
  { id: 3375, name: "Bitcoin", symbol: "BTC" },
  { id: 3306, name: "Ethereum", symbol: "ETH" },
];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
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
  test("SDK_ENDPOINTS covers all 14 documented Token Metrics operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /v1/correlation");
    expect(keys).toContain("GET /v1/indices");
    expect(keys).toContain("GET /v1/investor-grades");
    expect(keys).toContain("GET /v1/market-indicator");
    expect(keys).toContain("GET /v1/price");
    expect(keys).toContain("GET /v1/price-prediction");
    expect(keys).toContain("GET /v1/quantmetrics-tier-1");
    expect(keys).toContain("GET /v1/quantmetrics-tier-2");
    expect(keys).toContain("GET /v1/resistance-support");
    expect(keys).toContain("GET /v1/scenario-analysis");
    expect(keys).toContain("GET /v1/sentiments");
    expect(keys).toContain("GET /v1/tokens");
    expect(keys).toContain("GET /v1/trader-grades");
    expect(keys).toContain("GET /v1/trading-indicator");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors every SDK endpoint with a schema and handler", () => {
    const toolList = MCP_TOOLS as readonly { method: string; path: string }[];
    expect(toolList.length).toBe(SDK_ENDPOINTS.length);
    const toolKeys = toolList.map((tool) => `${tool.method} ${tool.path}`);
    for (const entry of SDK_ENDPOINTS) {
      expect(toolKeys).toContain(`${entry.method} ${entry.path}`);
    }
    for (const tool of toolList) {
      expect(typeof tool.method).toBe("string");
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("tokens")?.path).toBe("/v1/tokens");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("TokenMetricsClient", () => {
  test("sends query parameters and API key header for correlation", async () => {
    const mock = makeFetch([jsonResponse(CORRELATION_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.correlation({ tokens: "3375, 3306", limit: 1000 });

    expect(Array.isArray(result)).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.tokenmetrics.com");
    expect(url.pathname).toBe("/v1/correlation");
    expect(url.searchParams.get("tokens")).toBe("3375, 3306");
    expect(url.searchParams.get("limit")).toBe("1000");
  });

  test("omits undefined query parameters and maps snake_case token filters", async () => {
    const mock = makeFetch([jsonResponse(TOKENS_SAMPLE)]);
    const client = new TokenMetricsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.tokens({ tokenIds: "3375", tokenSymbols: "btc" });

    expect(Array.isArray(result)).toBe(true);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/tokens");
    expect(url.searchParams.get("token_ids")).toBe("3375");
    expect(url.searchParams.get("token_symbols")).toBe("btc");
    expect(url.searchParams.has("token_names")).toBe(false);
  });

  test("hits the price endpoint with pagination parameters", async () => {
    const mock = makeFetch([jsonResponse({ data: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.price({ tokens: "3375", page: 2, limit: 50, startDate: "2023-01-10" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/price");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("startDate")).toBe("2023-01-10");
    expect(url.searchParams.has("endDate")).toBe(false);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(CORRELATION_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.correlation({ tokens: "3375" });

    expect(Array.isArray(result)).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 502),
      jsonResponse(TOKENS_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.tokens({ tokenNames: "Bitcoin" });

    expect(Array.isArray(result)).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.sentiments({ tokens: "3375" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("returns raw text when the response is not JSON", async () => {
    const mock = makeFetch([rawResponse("plain text body")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.marketIndicator({ limit: 5 });

    expect(result).toBe("plain text body");
  });

  test("rejects a non-http base URL before issuing a request", () => {
    expect(() => buildRequestUrl("file:///etc/passwd", "/v1/tokens")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(TOKENS_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "value\r\nInjected: 1" } });

    await expect(client.tokens({})).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("tokens handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(TOKENS_SAMPLE)]);
    const tool = createTokensTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ tokenIds: "3375", tokenSymbols: "btc" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(Array.isArray(result)).toBe(true);
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("token_ids")).toBe("3375");
  });

  test("correlation handler forwards tokens and limit", async () => {
    const mock = makeFetch([jsonResponse(CORRELATION_SAMPLE)]);
    const tool = createCorrelationTool({ fetch: mock.fetch });
    await tool.handler({ tokens: "3375, 3306", limit: 10 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/correlation");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  test("schemas reject unknown properties and invalid values", () => {
    expect(TokensInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(PriceInput.safeParse({ page: -1 }).success).toBe(false);
    expect(PriceInput.safeParse({ limit: 1.5 }).success).toBe(false);
    expect(PriceInput.safeParse({ page: 3, limit: 25 }).success).toBe(true);
  });

  test("handler surfaces ApiError from the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ error: "unauthorized" }, 401)]);
    const tool = createTokensTool({ fetch: mock.fetch });

    await expect(tool.handler({ tokenNames: "Bitcoin" })).rejects.toBeInstanceOf(ApiError);
  });
});
