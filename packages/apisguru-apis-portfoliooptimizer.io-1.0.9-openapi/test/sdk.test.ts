import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  PortfolioOptimizerClient,
  SDK_ENDPOINTS,
  SDK_HTTP_METHOD,
  createClient,
  serializeBody,
} from "../src/client.js";
import { ENDPOINTS } from "../src/endpoints.js";
import {
  MCP_SERVER_INFO,
  MCP_TOOLS,
  McpToolInputSchema,
  callTool,
  createTool,
  findTool,
  findToolByOperationId,
  listTools,
  runTool,
  toToolName,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const VOLATILITY_BODY = {
  assets: [{ assetReturns: [0.01, 0, 0.02, -0.03] }],
};

function endpointFor(path: string) {
  const endpoint = ENDPOINTS.find((entry) => entry.path === path);
  if (!endpoint) throw new Error(`missing endpoint ${path}`);
  return endpoint;
}

describe("endpoint manifest", () => {
  test("every specification path is declared exactly once as a POST operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINTS.length);
    expect(SDK_ENDPOINTS.length).toBe(94);
    const seen = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe(SDK_HTTP_METHOD);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      const key = `${endpoint.method} ${endpoint.path}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
    expect(seen.has("POST /assets/volatility")).toBe(true);
    expect(seen.has("POST /portfolio/optimization/equal-weighted")).toBe(true);
    expect(seen.has("POST /portfolio/simulation/rebalancing/random-weight")).toBe(true);
  });

  test("operation ids are unique", () => {
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("PortfolioOptimizerClient", () => {
  test("posts the JSON body to the default base URL", async () => {
    const mock = makeFetch([jsonResponse({ assets: [{ assetVolatility: 0.0187 }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.call<{ assets: Array<{ assetVolatility: number }> }>(
      "postAssetsVolatility",
      VOLATILITY_BODY,
    );

    expect(result.assets[0]?.assetVolatility).toBeCloseTo(0.0187, 4);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.portfoliooptimizer.io");
    expect(url.pathname).toBe("/v1/assets/volatility");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(VOLATILITY_BODY);
  });

  test("honours a custom base URL and an API key header", async () => {
    const mock = makeFetch([jsonResponse({ portfolios: [] })]);
    const client = new PortfolioOptimizerClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/api/v2/",
      apiKey: "test-key",
    });
    await client.call("postPortfolioOptimizationEqualWeighted", { assets: 2 });

    const call = mock.calls[0];
    expect(call?.url).toBe("https://example.test/api/v2/portfolio/optimization/equal-weighted");
    expect(call?.headers.get("X-API-Key")).toBe("test-key");
  });

  test("callByPath reaches the same endpoint as call", async () => {
    const mock = makeFetch([jsonResponse({ assetsWeights: [0.5, 0.5] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.callByPath<{ assetsWeights: number[] }>(
      "/portfolio/optimization/equal-weighted",
      { assets: 2 },
    );

    expect(result.assetsWeights).toEqual([0.5, 0.5]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/v1/portfolio/optimization/equal-weighted",
    );
  });

  test("retries a 429 response honouring Retry-After", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ assetsWeights: [0.5, 0.5] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.call<{ assetsWeights: number[] }>(
      "postPortfolioOptimizationEqualWeighted",
      { assets: 2 },
    );

    expect(result.assetsWeights).toEqual([0.5, 0.5]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses with exponential backoff until success", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 502),
      jsonResponse({ assetsWeights: [0.4, 0.6] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.call<{ assetsWeights: number[] }>(
      "postPortfolioOptimizationMaximumReturn",
      { assets: 2, assetsReturns: [0.02, 0.01] },
    );

    expect(result.assetsWeights).toEqual([0.4, 0.6]);
    expect(mock.calls.length).toBe(3);
  });

  test("gives up after exhausting retries and throws a retryable ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    const error = await client
      .call("postAssetsVariance", VOLATILITY_BODY)
      .then(() => undefined)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
    expect((error as ApiError).retryable).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("does not retry a 400 response", async () => {
    const mock = makeFetch([jsonResponse({ message: "assets: must be >= 2" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client
      .call("postAssetsVolatility", { assets: [] })
      .then(() => undefined)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).body).toEqual({ message: "assets: must be >= 2" });
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a malformed JSON success response", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.call("postAssetsVolatility", VOLATILITY_BODY)).rejects.toBeInstanceOf(
      ApiError,
    );
  });

  test("rejects an unknown operation id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.call("doesNotExist", {})).rejects.toThrow("Unknown operationId");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks absolute and protocol relative paths (SSRF)", () => {
    const client = createClient({ baseUrl: DEFAULT_BASE_URL });
    expect(() => client.resolveUrl("https://evil.test/steal")).toThrow("origin mismatch");
    expect(() => client.resolveUrl("//evil.test/steal")).toThrow("origin mismatch");
    expect(() => client.resolveUrl("/assets/volatility")).not.toThrow();
  });

  test("rejects non http(s) base URLs", () => {
    const client = createClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.resolveUrl("/assets/volatility")).toThrow("Unsupported protocol");
  });

  test("propagates an external abort signal", async () => {
    const controller = new AbortController();
    const abortingFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      controller.abort();
      if (init?.signal?.aborted) {
        const error = new Error("aborted");
        error.name = "AbortError";
        throw error;
      }
      return jsonResponse({});
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: abortingFetch, maxRetries: 0 });

    await expect(
      client.call("postAssetsVolatility", VOLATILITY_BODY, { signal: controller.signal }),
    ).rejects.toThrow(/aborted/i);
  });

  test("serializeBody refuses prototype pollution keys", () => {
    expect(() => serializeBody(JSON.parse('{"__proto__": {"polluted": true}}'))).toThrow(
      "Forbidden property",
    );
    expect(serializeBody({ assets: 2 })).toBe('{"assets":2}');
    expect(serializeBody(undefined)).toBeUndefined();
  });

  test("serializeBody refuses circular structures", () => {
    const circular: Record<string, unknown> = { assets: 2 };
    circular.self = circular;
    expect(() => serializeBody(circular)).toThrow("Circular reference");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_SERVER_INFO.toolCount).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe(SDK_HTTP_METHOD);
      expect(tool.name).toBe(toToolName(tool.path));
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("tool lookup by name and by operation id", () => {
    expect(findTool("assets_volatility")?.path).toBe("/assets/volatility");
    expect(findToolByOperationId("postPortfolioOptimizationEqualWeighted")?.path).toBe(
      "/portfolio/optimization/equal-weighted",
    );
    expect(findTool("nope")).toBeUndefined();
    expect(findToolByOperationId("nope")).toBeUndefined();
  });

  test("assets_volatility handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ assets: [{ assetVolatility: 0.1 }] })]);
    const tool = createTool(endpointFor("/assets/volatility"), { fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ body: VOLATILITY_BODY });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toEqual({ assets: [{ assetVolatility: 0.1 }] });
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/assets/volatility");
  });

  test("tool input schema rejects unknown properties and non object bodies", () => {
    expect(McpToolInputSchema.safeParse({ body: {}, unexpected: true }).success).toBe(false);
    expect(McpToolInputSchema.safeParse({ body: [] }).success).toBe(false);
    expect(McpToolInputSchema.safeParse({ body: {}, headers: { "X-Test": "1" } }).success).toBe(
      true,
    );
    expect(McpToolInputSchema.safeParse({ body: {}, headers: { "X-Test": 1 } }).success).toBe(
      false,
    );
  });

  test("runTool forwards headers and rejects unknown tools", async () => {
    const mock = makeFetch([jsonResponse({ assetsWeights: [0.5, 0.5] })]);
    const result = await runTool(
      "portfolio_optimization_equal_weighted",
      { body: { assets: 2 }, headers: { "X-Trace": "abc" } },
      { fetch: mock.fetch },
    );
    expect(result).toEqual({ assetsWeights: [0.5, 0.5] });
    expect(mock.calls[0]?.headers.get("X-Trace")).toBe("abc");

    await expect(runTool("missing_tool", { body: {} })).rejects.toThrow("Unknown MCP tool");
  });

  test("callTool returns text content on success and an error flag on failure", async () => {
    const okFetch = makeFetch([jsonResponse({ assetsWeights: [1, 0] })]).fetch;
    const ok = await callTool(
      "portfolio_optimization_equal_weighted",
      { body: { assets: 2 } },
      { fetch: okFetch },
    );
    expect(ok.isError).toBe(false);
    expect(ok.content[0]?.text).toBe('{"assetsWeights":[1,0]}');

    const badFetch = makeFetch([jsonResponse({ message: "bad request" }, 400)]).fetch;
    const bad = await callTool(
      "portfolio_optimization_equal_weighted",
      { body: { assets: 2 } },
      { fetch: badFetch },
    );
    expect(bad.isError).toBe(true);
    expect(bad.content[0]?.text).toContain("400");

    const invalid = await callTool("portfolio_optimization_equal_weighted", { nope: 1 });
    expect(invalid.isError).toBe(true);
  });
});
