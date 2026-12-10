import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AxessoClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const productUrl = "https://www.amazon.com/dp/B077Q3YRP5";

const productDetails = {
  asin: "B077Q3YRP5",
  productTitle: "Playstation 4",
  price: 129.99,
  prime: true,
  features: ["500GB", "Dualshock controller"],
  responseMessage: "Product successfully found!",
  responseStatus: "PRODUCT_FOUND_RESPONSE",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /amz/amazon-lookup-buy-recommendations",
      "GET /amz/amazon-lookup-product",
      "GET /amz/amazon-search-by-keyword",
      "GET /amz/sort-options",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AxessoClient", () => {
  test("requestBuyRecommendation sends the encoded product url and API key", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ buyRecommendations: ["https://www.amazon.com/dp/X"], numberOfProducts: 1 })
    );
    const client = new AxessoClient({ fetch, apiKey: "secret-key" });
    const result = await client.requestBuyRecommendation(productUrl);
    expect(result.numberOfProducts).toBe(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.axesso.de");
    expect(url.pathname).toBe("/amz/amazon-lookup-buy-recommendations");
    expect(url.searchParams.get("url")).toBe(productUrl);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-Api-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("requestProduct forwards the optional size parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(productDetails));
    const client = createClient({ fetch });
    const details = await client.requestProduct(productUrl, { size: "500GB" });
    expect(details.asin).toBe("B077Q3YRP5");
    expect(details.prime).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/amz/amazon-lookup-product");
    expect(url.searchParams.get("size")).toBe("500GB");
    const withoutSize = mockFetch(() => json(productDetails));
    await new AxessoClient({ fetch: withoutSize.fetch }).requestProduct(productUrl);
    expect(new URL(withoutSize.calls[0]?.url ?? "").searchParams.has("size")).toBe(false);
  });

  test("keywordSearch applies defaults and clamps the result count", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ keyword: "Playstation 4", domainCode: "com", foundProducts: ["B077Q3YRP5"] })
    );
    const client = new AxessoClient({ fetch });
    const result = await client.keywordSearch({ keyword: "  Playstation 4 ", domainCode: "COM" });
    expect(result.foundProducts).toEqual(["B077Q3YRP5"]);
    let url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/amz/amazon-search-by-keyword");
    expect(url.searchParams.get("keyword")).toBe("Playstation 4");
    expect(url.searchParams.get("domainCode")).toBe("com");
    expect(url.searchParams.get("sortBy")).toBe("relevanceblender");
    expect(url.searchParams.get("numberOfProducts")).toBe("20");

    await client.keywordSearch({ keyword: "tv", domainCode: "de", sortBy: "price-asc-rank", numberOfProducts: 50 });
    url = new URL(calls[1]?.url ?? "");
    expect(url.searchParams.get("sortBy")).toBe("price-asc-rank");
    expect(url.searchParams.get("numberOfProducts")).toBe("20");

    await expect(client.keywordSearch({ keyword: "   ", domainCode: "com" })).rejects.toThrow(
      "Keyword must not be empty"
    );
    await expect(client.keywordSearch({ keyword: "tv", domainCode: "http://evil" })).rejects.toThrow(
      "Invalid domain code"
    );
    await expect(
      client.keywordSearch({ keyword: "tv", domainCode: "com", numberOfProducts: 0 })
    ).rejects.toThrow("positive integer");
  });

  test("sortOptions decodes the nested sort option entries", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        resultSize: 1,
        sortOptions: [{ order: 1, sortName: "relevanceblender", strategy: "AMAZON_FEATURED" }],
      })
    );
    const client = new AxessoClient({ fetch });
    const result = await client.sortOptions();
    expect(result.resultSize).toBe(1);
    expect(result.sortOptions?.[0]?.strategy).toBe("AMAZON_FEATURED");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/amz/sort-options");
  });

  test("rejects unsupported product urls before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AxessoClient({ fetch });
    await expect(client.requestProduct("file:///etc/passwd")).rejects.toThrow(
      "Unsupported product url protocol"
    );
    await expect(client.requestBuyRecommendation("   ")).rejects.toThrow(
      "Product url must not be empty"
    );
    await expect(client.requestBuyRecommendation("not a url")).rejects.toThrow(
      "Invalid product url"
    );
    expect(calls).toHaveLength(0);
  });

  test("buildUrl normalizes the base path and rejects foreign origins", () => {
    expect(() => new AxessoClient({ baseUrl: "ftp://example.test" }).buildUrl("/amz/sort-options")).toThrow(
      "Unsupported protocol"
    );
    const client = new AxessoClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/amz/sort-options").toString()).toBe(
      "https://example.test/api/amz/sort-options"
    );
    expect(
      client.buildUrl("/amz/amazon-search-by-keyword", { keyword: "tv", empty: "" }).toString()
    ).toBe("https://example.test/api/amz/amazon-search-by-keyword?keyword=tv");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ resultSize: 0 })
    );
    const client = new AxessoClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.sortOptions()).resolves.toEqual({ resultSize: 0 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new AxessoClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.sortOptions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing parameter" }, 400));
    const client = new AxessoClient({ fetch, maxRetries: 3 });
    await expect(client.requestBuyRecommendation(productUrl)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AxessoClient({ fetch, maxRetries: 0 });
    await expect(client.sortOptions()).rejects.toThrow("Malformed JSON response");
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
    const client = new AxessoClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.sortOptions({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new AxessoClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.sortOptions()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("request_product handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(productDetails));
    const tools = createMcpTools(new AxessoClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "request_product");
    if (!tool) {
      throw new Error("request_product tool missing");
    }
    const result = await tool.handler({ url: productUrl, size: "500GB" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").asin).toBe("B077Q3YRP5");
  });

  test("keyword_search validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new AxessoClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("keyword_search", { keyword: "", domainCode: "com" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("keyword_search", { keyword: "tv", domainCode: "com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("sort_options and request_buy_recommendation handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/sort-options")
        ? json({ resultSize: 2, sortOptions: [] })
        : json({ numberOfProducts: 0, buyRecommendations: [] })
    );
    const server = createMcpServer(new AxessoClient({ fetch }));
    const sorts = await server.callTool("sort_options", {});
    expect(sorts.isError).toBeUndefined();
    expect(JSON.parse(sorts.content[0]?.text ?? "{}").resultSize).toBe(2);
    const recommendations = await server.callTool("request_buy_recommendation", { url: productUrl });
    expect(recommendations.isError).toBeUndefined();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/amz/sort-options",
      "/amz/amazon-lookup-buy-recommendations",
    ]);
    const rejected = await server.callTool("request_buy_recommendation", { url: "mailto:a@b.c" });
    expect(rejected.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new AxessoClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-axesso.de-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
