import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ShopClient,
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

const sampleResponse = {
  results: [
    {
      title: "Wireless Headphones",
      description: "Noise cancelling over-ear headphones",
      price: 199.99,
      currency_code: "USD",
      url: "https://shop.example.com/products/headphones",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /openai/details",
      "GET /openai/search",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ShopClient", () => {
  test("search hits /openai/search and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new ShopClient({ fetch, headers: { "X-Trace": "abc" } });
    const result = await client.search({
      query: "headphones",
      price_min: 10,
      price_max: 500,
      similar_to_id: "p_1",
      num_results: "5",
    });
    expect(result.results?.[0]?.title).toBe("Wireless Headphones");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://server.shop.app");
    expect(url.pathname).toBe("/openai/search");
    expect(url.searchParams.get("query")).toBe("headphones");
    expect(url.searchParams.get("price_min")).toBe("10");
    expect(url.searchParams.get("price_max")).toBe("500");
    expect(url.searchParams.get("similar_to_id")).toBe("p_1");
    expect(url.searchParams.get("num_results")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("search validates the price range and result count", async () => {
    const client = new ShopClient({ fetch: mockFetch(() => json(sampleResponse)).fetch });
    await expect(client.search({ price_min: 20, price_max: 10 })).rejects.toThrow(
      "price_min must not be greater than price_max"
    );
    await expect(client.search({ price_min: -1 })).rejects.toThrow("finite non-negative number");
    await expect(client.search({ num_results: "11" })).rejects.toThrow("between 1 and 10");
    await expect(client.search({ num_results: "0" })).rejects.toThrow("between 1 and 10");
  });

  test("details sends the ids query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = createClient({ fetch });
    const details = await client.details({ ids: "p_1,p_2" });
    expect(details.results).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/openai/details");
    expect(url.searchParams.get("ids")).toBe("p_1,p_2");
    await expect(client.details({ ids: "   " })).rejects.toThrow("at least one product id");
  });

  test("buildUrl rejects unsupported protocols and normalizes the base path", () => {
    expect(() =>
      new ShopClient({ baseUrl: "ftp://example.test" }).buildUrl("/openai/search")
    ).toThrow("Unsupported protocol");
    const client = new ShopClient({ baseUrl: "https://example.test/api/v1/" });
    expect(client.buildUrl("/openai/search").toString()).toBe(
      "https://example.test/api/v1/openai/search"
    );
    expect(client.buildUrl("/openai/search", { query: "shoes", empty: "" }).toString()).toBe(
      "https://example.test/api/v1/openai/search?query=shoes"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleResponse)
    );
    const client = new ShopClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.search({ query: "shoes" })).resolves.toEqual(sampleResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ShopClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.search().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new ShopClient({ fetch, maxRetries: 3 });
    await expect(client.details({ ids: "p_1" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ShopClient({ fetch, maxRetries: 0 });
    await expect(client.search()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ShopClient({
      fetch: mockFetch(() => json(sampleResponse)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.search()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts when the caller signal is aborted", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ShopClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.search({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const sortKeys = (entries: readonly string[]): string[] => [...entries].sort();
    expect(sortKeys(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))).toEqual(
      sortKeys(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`))
    );
    expect(sortKeys(MCP_TOOLS.map((tool) => tool.operationId))).toEqual(
      sortKeys(SDK_ENDPOINTS.map((entry) => entry.operationId))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_products handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const tools = createMcpTools(new ShopClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_products");
    if (!tool) {
      throw new Error("search_products tool missing");
    }
    const result = await tool.handler({ query: "headphones", num_results: "3" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as {
      results: { price: number }[];
    };
    expect(payload.results[0]?.price).toBe(199.99);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("num_results")).toBe("3");
  });

  test("product_details validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new ShopClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("product_details", { ids: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("product_details", { ids: "p_1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ShopClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-shop.app-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
